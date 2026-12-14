import type { Obj } from './astro'
const db = new Promise<IDBDatabase>((resolve, reject) => {
  const req = indexedDB.open('real-universe-v1', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('catalog')
  req.onsuccess = () => resolve(req.result)
  req.onerror = reject
}).catch(() => null)
let version = ''
async function cached(k: string) {
  const store = (await db)?.transaction('catalog').objectStore('catalog')
  if (!store) return
  return new Promise<any>((resolve) => {
    const r = store.get(k)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => resolve(null)
  })
}
export async function get(k: string) {
  const key = k === 'manifest' ? k : k + version
  let v = k === 'manifest' ? null : await cached(key)
  if (!v) {
    try {
      const r = await fetch(import.meta.env.BASE_URL + 'data/' + k + '.json')
      if (!r.ok) throw Error()
      v = await r.json()
      ;(await db)
        ?.transaction('catalog', 'readwrite')
        .objectStore('catalog')
        .put(v, key)
    } catch {
      v = v || (await cached(key))
      if (!v) throw Error('此区域未缓存')
    }
  }
  if (k === 'manifest') version = String(v.version)
  return v
}
export async function tiles(point: number[], r: number, chunks: any[]) {
  try {
    if (staticMode) throw Error()
    const p = new URLSearchParams({
      x: String(point[0]),
      y: String(point[1]),
      z: String(point[2]),
      radius: String(r),
    })
    const res = await fetch('/api/tiles?' + p)
    if (res.ok) return (await res.json()).map((x: any) => x[0])
  } catch {}
  return chunks
    .filter((c) => c.bounds)
    .map((c) => [
      c.key,
      Math.hypot(
        ...c.bounds.map(([a, b]: number[], i: number) =>
          Math.max(a - point[i], point[i] - b, 0),
        ),
      ),
    ])
    .filter((x) => x[1] <= r)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 12)
    .map((x) => x[0])
}
export async function search(p: URLSearchParams): Promise<Obj[]> {
  const key = 'q' + version + p
  try {
    if (staticMode) return await localSearch(p)
    const r = await fetch('/api/search?' + p)
    if (!r.ok) throw Error()
    const rows = await r.json()
    ;(await db)
      ?.transaction('catalog', 'readwrite')
      .objectStore('catalog')
      .put(rows, key)
    return rows
  } catch {
    const old = await cached(key)
    if (old) return old
    throw Error('目录服务离线，仅显示本地对象')
  }
}
const staticMode =
  location.hostname.endsWith('.github.io') ||
  location.search.includes('static=1')
let catalog: Promise<any[]> | undefined
const norm = (x: string) =>
  x
    .toLowerCase()
    .replace(/\s/g, '')
    .replace(/(ngc|ic|m)0+(?=\d)/g, '$1')
async function localSearch(p: URLSearchParams) {
  catalog ??= get('index').catch((e) => {
    catalog = undefined
    throw e
  })
  const rows = await catalog,
    word = norm(p.get('q') || ''),
    spec = p.get('spec')?.toUpperCase(),
    type = p.get('type')
  const filters = [5, 6, 7, 9, 10, 11]
    .map((i, j) => {
      const k = ['pc', 'mass', 'r', 'mag', 'ra', 'dec'][j]
      return { i, min: p.get(k + 'min'), max: p.get(k + 'max') }
    })
    .filter((f) => f.min || f.max)
  const found = []
  for (const x of rows) {
    if (
      (type && x[2] !== type) ||
      (spec && !x[8]?.toUpperCase().startsWith(spec))
    )
      continue
    if (
      filters.some(
        ({ i, min, max }) =>
          x[i] == null || (min && x[i] < +min) || (max && x[i] > +max),
      )
    )
      continue
    if (word && !(x.key ??= norm(x.slice(0, 5).join(' '))).includes(word))
      continue
    const exact =
      word &&
      [x[0], x[1], ...(x[4] || '').split(' · ')].some((k) => norm(k) === word)
    found.push({ x, rank: (exact ? -1e12 : 0) + (x[5] ?? 1e11) })
  }
  return found
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 50)
    .map(({ x }) => ({
      id: x[0],
      n: x[1],
      t: x[2],
      src: x[3],
      en: x[4],
      chunk: x[12],
      slot: x[13],
    }))
}
