import http from 'node:http'
import fs from 'node:fs'
import { gzip } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { resolve, extname, sep } from 'node:path'
import { promisify } from 'node:util'
const root = fileURLToPath(new URL('./dist/', import.meta.url))
const data = (f) => JSON.parse(fs.readFileSync(root + 'data/' + f + '.json'))
const manifest = data('manifest'),
  norm = (s) =>
    s
      .toLowerCase()
      .replace(/\s/g, '')
      .replace(/(ngc|ic|m)0+(?=\d)/g, '$1')
const db = process.env.DATABASE_URL
  ? new (await import('pg')).default.Pool({ connectionString: process.env.DATABASE_URL })
  : null
const index = db ? [] : data('index')
const keys = index.map((x) => norm(x.slice(0, 5).join(' ')))
const pages = new Map()
function detail(x) {
  const key = x[12]
  if (!pages.has(key)) {
    if (pages.size >= 20) pages.delete(pages.keys().next().value)
    pages.set(key, data(key))
  }
  return pages.get(key)[x[13]]
}
const param = (q, name, def) =>
  q.has(name) && q.get(name) !== '' && isFinite(+q.get(name)) ? +q.get(name) : def
async function search(q) {
  const word = norm((q.get('q') || '').slice(0, 120)),
    spec = q.get('spec')?.toUpperCase(),
    type = q.get('type')
  const cond = [],
    args = [],
    add = (s, v) => cond.push(s.replace('?', '$' + args.push(v)))
  const ranges = []
  for (const [i, k] of [
    [5, 'pc'],
    [6, 'mass'],
    [7, 'r'],
    [9, 'mag'],
    [10, 'ra'],
    [11, 'dec'],
  ]) {
    for (const edge of ['min', 'max']) {
      let v = param(q, k + edge, null)
      if (v == null) continue
      const min = edge === 'min'
      ranges.push([i, min, v])
      add(k + (min ? '>=' : '<=') + '?', v)
    }
  }
  const region = ['x', 'y', 'z', 'radius'].map((k) => param(q, k, null))
  const near = region.every((x) => x != null) && region[3] >= 0
  if (db) {
    if (word) add('strpos(keywords,?)>0', word)
    if (type) add('kind=?', type)
    if (spec) add('strpos(upper(spec),?)=1', spec)
    if (near) {
      let n = args.length
      args.push(...region)
      cond.push(
        'ST_3DDWithin(pos,ST_MakePoint($' + (n + 1) + ',$' + (n + 2) + ',$' + (n + 3) + '),$' + (n + 4) + ')',
      )
    }
    const sql =
      'SELECT obj FROM sky ' +
      (cond.length ? 'WHERE ' + cond.join(' AND ') : '') +
      " ORDER BY (lower(obj->>'n')=$" +
      args.push(word) +
      ') DESC,pc LIMIT 50'
    return (await db.query(sql, args)).rows.map((x) => x.obj)
  }
  let found = []
  for (let j = 0; j < index.length; j++) {
    if (word && !keys[j].includes(word)) continue
    const x = index[j]
    if ((type && x[2] !== type) || (spec && !x[8]?.toUpperCase().startsWith(spec))) continue
    if (ranges.some(([i, min, v]) => x[i] == null || (min ? x[i] < v : x[i] > v))) continue
    if (near) {
      if (!x[5]) continue
      let a = (x[10] * Math.PI) / 180,
        d = (x[11] * Math.PI) / 180,
        c = x[5] * Math.cos(d)
      if (
        Math.hypot(
          c * Math.cos(a) - region[0],
          x[5] * Math.sin(d) - region[1],
          -c * Math.sin(a) - region[2],
        ) > region[3]
      )
        continue
    }
    const exact = word && [x[0], x[1], ...(x[4] || '').split(' · ')].some((k) => norm(k) === word)
    found.push({ x, rank: (exact ? -1e12 : 0) + (x[5] ?? 1e11) })
  }
  return found
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 50)
    .map((a) => detail(a.x))
}
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
}
export const server = http.createServer(async (req, res) => {
  try {
    const { pathname: p, searchParams: q } = new URL(req.url, 'http://localhost')
    const json = (obj) => {
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(obj))
    }
    if (p === '/api/search') return json(await search(q))
    if (p === '/api/health') return json({ mode: db ? 'PostGIS' : 'files', counts: manifest.counts })
    if (p === '/api/tiles') {
      const pos = ['x', 'y', 'z'].map((k) => param(q, k, 0)),
        r = param(q, 'radius', 20)
      return json(
        manifest.chunks
          .filter((c) => c.bounds)
          .map((c) => [
            c.key,
            Math.hypot(...c.bounds.map(([a, b], i) => Math.max(a - pos[i], pos[i] - b, 0))),
          ])
          .filter((x) => x[1] <= r)
          .sort((a, b) => a[1] - b[1])
          .slice(0, 12),
      )
    }
    const f = resolve(root, '.' + (p === '/' ? '/index.html' : decodeURIComponent(p)))
    if (!f.startsWith(root) || !types[extname(f)]) throw Error()
    let b = await fs.promises.readFile(f)
    if (/gzip/.test(req.headers['accept-encoding']) && /\.(js|html|css|json)$/.test(f)) {
      b = await promisify(gzip)(b, { level: 3 })
      res.setHeader('Content-Encoding', 'gzip')
      res.setHeader('Vary', 'Accept-Encoding')
    }
    res.setHeader('Content-Type', types[extname(f)])
    res.setHeader('Cache-Control', 'no-cache')
    res.end(b)
  } catch (e) {
    res.statusCode = req.url.startsWith('/api/') ? 500 : 404
    res.end('Unavailable')
  }
})
server.listen(+(process.env.PORT ?? 4173), process.env.HOST || '127.0.0.1', () =>
  console.log('Real Universe · http://localhost:' + server.address().port),
)
