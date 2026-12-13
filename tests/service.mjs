import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'
const base = process.env.URL || 'http://127.0.0.1:4173/'
const json = async (u) => {
  const r = await fetch(base + u)
  assert.equal(r.status, 200)
  return r.json()
}
const queries = [
  'q=M31',
  'q=HIP%2032349',
  'q=Gaia%20DR3%20263916742385357056',
  'pcmax=3&spec=M',
  'rmin=1000&rmax=30000&massmax=1e25',
  'magmax=2&ramin=1&ramax=180&decmin=-90&decmax=60',
  'x=0&y=0&z=0&radius=5',
  'q=Proxima%20Cen%20b',
  'q=NGC%20224',
  'q=IC%201',
]
const expected = ['NGC0224', 'HYG 32263', 'Gaia DR3 263916742385357056']
for (const [i, q] of queries.entries()) {
  const a = await json('api/search?' + q)
  console.log(q, a.length, a[0]?.id)
  assert.ok(a.length > 0)
  if (expected[i]) assert.equal(a[0].id, expected[i])
}
const t = performance.now(),
  elapsed = []
for (let j = 0; j < 10; j++) {
  await Promise.all(
    queries.map(async (q) => {
      const begin = performance.now()
      await json('api/search?' + q)
      elapsed.push(performance.now() - begin)
    }),
  )
}
console.log(
  '100 queries, concurrency 10, elapsed ms',
  Math.round(performance.now() - t),
  'p95 ms',
  Math.round(elapsed.sort((a, b) => a - b)[94]),
)
const nearby = await json('api/tiles?x=0&y=0&z=0&radius=25')
assert.ok(nearby.length)
for (const [key, d] of nearby) {
  assert.ok(d <= 25)
  assert.ok((await json('data/' + key + '.json')).length > 0)
}
console.log('tiles OK', nearby.length)
