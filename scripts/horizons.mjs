import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { promisify } from 'node:util'
const table = { start: 2460676.5, step: {}, fetched: new Date(), data: {}, queries: {} }
for (const id of [199, 299, 399, 301, 499, 599, 699, 799, 899, 999]) {
  const fine = [301, 599].includes(id)
  table.step[id] = fine ? 0.25 : 1
  const query =
    "https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND='" +
    id +
    "'&OBJ_DATA='NO'&MAKE_EPHEM='YES'&EPHEM_TYPE='VECTORS'&CENTER='500@10'&START_TIME='2025-01-01'&STOP_TIME='2030-01-01'&STEP_SIZE='" +
    (fine ? '6h' : '1d') +
    "'&REF_PLANE='FRAME'&OUT_UNITS='AU-D'&CSV_FORMAT='YES'&VEC_TABLE='2'"
  const response = JSON.parse(
    execFileSync(
      'curl',
      [...(process.platform === 'win32' ? ['--ssl-revoke-best-effort'] : []), '-fLsS', '--retry', '2', query],
      { maxBuffer: 8e6 },
    ).toString(),
  )
  const rows = response.result
    ?.split('$$SOE')[1]
    ?.split('$$EOE')[0]
    .trim()
    .split('\n')
    .map((x) => x.split(','))
    .map(([jd, _, ...row], i) => {
      if (+jd !== table.start + i * table.step[id]) throw Error(jd)
      return row.slice(0, 6).map(Number)
    })
  if (
    rows?.length !== (fine ? 7305 : 1827) ||
    rows.some((row) => row.length !== 6 || !row.every(Number.isFinite))
  )
    throw Error(response.error || response.result.slice(0, 500))
  table.data[id] = rows
  table.queries[id] = query
  console.log(id, rows.length)
}
fs.writeFileSync('public/data/horizons.json', JSON.stringify(table))
