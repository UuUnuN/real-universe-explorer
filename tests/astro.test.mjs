import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  sample,
  setTable,
  angles,
  dir,
  AU,
  PC,
  LY,
  J2000,
  DAY,
  solar,
  star,
  pos,
  eclipses,
} from '../src/astro.ts'
const data = (k) => JSON.parse(readFileSync('public/data/' + k + '.json'))
setTable(data('horizons'))
test('RA/Dec, right handed EQJ and units', () => {
  for (const pair of [
    [0, 0],
    [90, 15],
    [359.98, -66],
    [223, 88],
  ]) {
    const xy = angles(dir(...pair))
    xy.forEach((v, i) => assert.ok(Math.abs(v - pair[i]) < 1e-9))
  }
  assert.ok(Math.abs(PC / LY - 3.26156378) < 1e-7)
})
test('one year proper motion and radial velocity', () => {
  const p = star({ ra: 0, dec: 0, pc: 1, epoch: 2000, pmx: 1000, pmy: 1000, rv: 1 }, J2000 + DAY * 365.25)
  assert.ok(Math.abs(p.z + AU) < 0.001 && Math.abs(p.y - AU) < 0.001)
  assert.ok(Math.abs(p.x - PC - 31557600) < 1)
})
test('no fabricated position when distance is missing', () =>
  assert.ok(Number.isNaN(pos({ ra: 32, dec: 60 }, J2000).x)))
test('independent Horizons geometric ICRF vectors halfway between daily samples', () => {
  // TLIST=2461042.0 TDB; reference origin Sun (500@10), AU-D, VEC_TABLE=2, REF_PLANE=FRAME.
  const reference = [
    ['399', -0.1828767788717711, 0.8864610012285963, 0.3842632428295779],
    ['301', -0.1822090651441208, 0.8884919630765447, 0.3853750106209288],
    ['599', -1.697618454436056, 4.514229815815938, 1.976244574469471],
  ]
  for (const [id, x, y, z] of reference) {
    const p = sample(id, 2461042.0)
    const error = Math.hypot(p.x - x * AU, p.z + y * AU, p.y - z * AU)
    console.log(id, 'error km', error)
    assert.ok(error < 1)
  }
})
test('03:00 TDB off-grid verification, all three below 1 km', () => {
  const rows = [
    ['399', -0.1764316181460304, 0.8875655082047763, 0.3847419847469221],
    ['301', -0.1755398406810423, 0.8895280103026163, 0.3858245023509895],
    ['599', -1.694907515087475, 4.514979721930656, 1.976500027467296],
  ]
  for (const [id, x, y, z] of rows) {
    const p = sample(id, 2461041.625)
    const error = Math.hypot(p.x - x * AU, p.z + y * AU, p.y - z * AU)
    console.log(id, '03:00 error km', error)
    assert.ok(error < 1)
  }
})
test('fallback, satellites and SBDB finite at multiple epochs', () => {
  for (const o of solar.concat(data('small')))
    for (const yr of [1900, 2026, 2100]) assert.ok(Number.isFinite(pos(o, Date.UTC(yr, 0)).length()))
})
test('April 2024 eclipse date', () =>
  assert.equal(new Date(eclipses(Date.UTC(2024, 3, 1))[0].ms).getUTCDate(), 8))
test('catalog integrity, uniqueness, epochs, missing values', () => {
  const idx = data('index'),
    man = data('manifest')
  assert.equal(new Set(idx.map((x) => x[0])).size, idx.length)
  assert.equal(
    man.chunks.reduce((n, c) => n + c.count, 0),
    idx.length,
  )
  assert.ok(idx.some((x) => x[3] === 'HYG' && !x[5]))
  for (const c of man.chunks)
    for (const x of data(c.key)) {
      assert.ok(x.ra >= 0 && x.ra <= 360 && Math.abs(x.dec) <= 90, x.id)
      assert.ok(x.pc == null || x.pc > 0, x.id)
      if (x.src === 'Gaia') assert.ok(x.epoch === 2016 && x.id.length >= 20)
      if (x.src === 'HYG') assert.ok(x.epoch === 2000 && !(x.pc >= 100000))
    }
})
