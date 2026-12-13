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
      ;(await db)?.transaction('catalog', 'readwrite').objectStore('catalog').put(v, key)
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
      Math.hypot(...c.bounds.map(([a, b]: number[], i: number) => Math.max(a - point[i], point[i] - b, 0))),
    ])
    .filter((x) => x[1] <= r)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 12)
    .map((x) => x[0])
}
export async function search(p: URLSearchParams): Promise<Obj[]> {
  const key = 'q' + version + p
  try {
    const r = await fetch('/api/search?' + p)
    if (!r.ok) throw Error()
    const rows = await r.json()
    ;(await db)?.transaction('catalog', 'readwrite').objectStore('catalog').put(rows, key)
    return rows
  } catch {
    const old = await cached(key)
    if (old) return old
    throw Error('目录服务离线，仅显示本地对象')
  }
}
