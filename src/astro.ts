import * as A from 'astronomy-engine'
import { Vector3 as V } from 'three'
export type Obj = { id: string; n: string; t: string; src: string; [key: string]: any }
export const AU = 149597870.7,
  LY = 9460730472580.8,
  PC = (AU * 648000) / Math.PI,
  DEG = Math.PI / 180,
  DAY = 86400000,
  J2000 = Date.UTC(2000, 0, 1, 12)
export const pcLy = PC / LY
export const sources: Record<string, string> = {
  JPL: 'JPL · 行星物理参数',
  SAT: 'JPL · 卫星物理参数 / 平均根数',
  IAU: 'IAU 2015 B3 · 标称值',
  SBDB: 'JPL SBDB · 密切根数',
  HYG: 'HYG v4.1 · HIP / HD',
  Gaia: 'ESA Gaia DR3',
  NASA: 'NASA Exoplanet Archive · PSCompPars',
  NGC: 'OpenNGC · NGC / IC',
  SDSS: 'SDSS DR16Q · VizieR VII/289',
  MW: 'ESO · 银河系中心近似',
  SIM: '程序化模拟',
  POS: '用户输入',
}
export const links: Record<string, string> = {
  JPL: 'https://ssd.jpl.nasa.gov/planets/phys_par.html',
  SAT: 'https://ssd.jpl.nasa.gov/sats/phys_par/',
  IAU: 'https://www.iau.org/static/resolutions/IAU2015_English.pdf',
  SBDB: 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html',
  HYG: 'https://github.com/astronexus/HYG-Database',
  Gaia: 'https://gea.esac.esa.int/archive/',
  NASA: 'https://exoplanetarchive.ipac.caltech.edu/',
  NGC: 'https://github.com/mattiaverga/OpenNGC',
  SDSS: 'https://vizier.cds.unistra.fr/viz-bin/VizieR?-source=VII/289',
  MW: 'https://cdn3.eso.org/public/images/eso0226a/',
}
const planets = [
  ['水星', 'Mercury', 2439.4, 0.1, 0.330103, 0.000021, 5.4289, 0.0007, 58.6462, 0.2408467, 3.7],
  ['金星', 'Venus', 6051.8, 1, 4.86731, 0.00023, 5.243, 0.003, -243.018, 0.61519726, 8.87],
  ['地球', 'Earth', 6371.0084, 0.0001, 5.97217, 0.00028, 5.5134, 0.0003, 0.99726968, 1.0000174, 9.8],
  ['火星', 'Mars', 3389.5, 0.2, 0.641691, 0.00003, 3.934, 0.0007, 1.02595676, 1.8808476, 3.71],
  ['木星', 'Jupiter', 69911, 6, 1898.125, 0.088, 1.3262, 0.0003, 0.41354, 11.862615, 24.79],
  ['土星', 'Saturn', 58232, 6, 568.317, 0.026, 0.6871, 0.0002, 0.44401, 29.447498, 10.44],
  ['天王星', 'Uranus', 25362, 7, 86.8099, 0.004, 1.27, 0.001, -0.71833, 84.016846, 8.87],
  ['海王星', 'Neptune', 24622, 19, 102.4092, 0.0048, 1.638, 0.004, 0.67125, 164.79132, 11.15],
  ['冥王星', 'Pluto', 1188.3, 1.6, 0.0130246, 0.000006, 1.853, 0.004, -6.3872, 247.92065, 0.62],
] as const
export const solar: Obj[] = [
  {
    id: '10',
    n: '太阳',
    en: 'Sun',
    src: 'IAU',
    t: '恒星',
    r: 695700,
    temp: 5772,
    lum: 1,
    spec: 'G2 V',
    mass: 1.9884e30,
    spin: 25.38,
    map: 'sun',
  },
  ...planets.map(([n, en, r, er, m, em, density, ed, spin, y, g], i) => ({
    id: String((i + 1) * 100 + 99),
    n,
    en,
    r,
    tempC: [167, 464, 15, -65, -110, -140, -195, -200, -225][i],
    t: i === 8 ? '矮行星' : '行星',
    src: 'JPL',
    mass: m * 1e24,
    density,
    spin,
    y,
    g,
    period: y * 365.25,
    err: { r: er, mass: em * 1e24, density: ed },
    map:
      en === 'Venus' ? 'venus_atmosphere' : en === 'Earth' ? 'earth_daymap' : i === 8 ? '' : en.toLowerCase(),
  })),
]
const moons = [
  ['月球', 'Moon', 1737.4, 0.1, 3.344, 0.001, 27.322],
  ['木卫一', 'Io', 1821.49, 0.5, 3.5276, 0.0029, 1.762732],
  ['木卫二', 'Europa', 1560.8, 0.3, 3.013, 0.0017, 3.525463],
  ['木卫三', 'Ganymede', 2631.2, 1.7, 1.9416, 0.0038, 7.155588],
  ['木卫四', 'Callisto', 2410.3, 1.5, 1.834, 0.0034, 16.69044],
] as const
moons.forEach(([n, en, r, er, density, ed, period], i) =>
  solar.push({
    id: String(i ? 500 + i : 301),
    n,
    en,
    r,
    density,
    period,
    err: { r: er, density: ed },
    src: 'SAT',
    t: '卫星',
    parent: i ? '599' : '399',
    map: i ? '' : 'moon',
  }),
)
export const earth = solar[3],
  sun = solar[0]
export const mw: Obj = {
  id: 'GAL C',
  n: '银河系',
  en: 'Milky Way',
  src: 'MW',
  t: '星系',
  ra: 266.405,
  dec: -28.936,
  pc: 26000 / pcLy,
}
export function dir(ra: number, dec: number) {
  const a = ra * DEG,
    d = dec * DEG,
    c = Math.cos(d)
  return new V(c * Math.cos(a), Math.sin(d), -c * Math.sin(a))
}
export function angles(v: V) {
  return [(Math.atan2(-v.z, v.x) / DEG + 360) % 360, Math.asin(v.y / (v.length() || 1)) / DEG]
}
export function star(o: Obj, ms: number) {
  const p = dir(o.ra, o.dec),
    d = o.pc * PC,
    years = 2000 + (ms - J2000) / DAY / 365.25 - (o.epoch || 2000),
    k = (DEG / 3600000) * years * d
  return p
    .multiplyScalar(d + (o.rv || 0) * years * 31557600)
    .addScaledVector(dir(o.ra + 90, 0), (o.pmx || 0) * k)
    .addScaledVector(dir(o.ra, o.dec + 90), (o.pmy || 0) * k)
}
export function eq(v: { x: number; y: number; z: number }) {
  return new V(v.x, v.z, -v.y)
}
export function small(o: Obj, ms: number) {
  const { e, a, i, om, w, ma, n } = o.el
  const M = ((ma + n * (new A.AstroTime(new Date(ms)).tt + 2451545 - o.epoch)) % 360) * DEG
  let E = M + Math.sign(Math.sin(M)) * 0.85 * e
  for (let j = 0; j < 14; j++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E))
  const x = a * (Math.cos(E) - e),
    y = a * Math.sqrt(1 - e * e) * Math.sin(E)
  const v = new V(x, y, 0)
    .applyAxisAngle(new V(0, 0, 1), w * DEG)
    .applyAxisAngle(new V(1, 0, 0), i * DEG)
    .applyAxisAngle(new V(0, 0, 1), om * DEG)
    .applyAxisAngle(new V(1, 0, 0), (84381.448 / 3600) * DEG)
  return eq(v).multiplyScalar(AU)
}
let horizons: any
export function setTable(v: any) {
  horizons = v
}
export function jd(ms: number) {
  return new A.AstroTime(new Date(ms)).tt + 2451545
}
export function sample(id: string, t: number) {
  const rows = horizons?.data[id]
  if (!rows) return
  const step = horizons.step[id] || 1,
    f = (t - horizons.start) / step
  if (f < 0 || f > rows.length - 1) return
  const i = Math.min(rows.length - 2, Math.floor(f)),
    u = f - i,
    a = rows[i],
    b = rows[i + 1]
  const q = [0, 1, 2].map(
    (j) =>
      (1 + 2 * u) * (1 - u) ** 2 * a[j] +
      u * (1 - u) ** 2 * a[j + 3] * step +
      (3 - 2 * u) * u * u * b[j] +
      (u - 1) * u * u * b[j + 3] * step,
  )
  return new V(q[0], q[2], -q[1]).multiplyScalar(AU)
}
export function relative(o: Obj, ms: number) {
  const t = jd(ms),
    s = sample(o.id, t)
  if (s) return o.parent ? s.sub(sample(o.parent, t)!) : s
  const d = new Date(ms)
  if (o.el) return small(o, ms)
  if (o.parent === '599') return eq((A.JupiterMoons(d) as any)[o.en.toLowerCase()]).multiplyScalar(AU)
  return eq(o.parent ? A.GeoMoon(d) : A.HelioVector(o.en as A.Body, d)).multiplyScalar(AU)
}
export function pos(o: Obj, ms: number): V {
  if (o.src === 'SIM') {
    const p = new V(...o.xyz)
    if (o.period) {
      const a = (2 * Math.PI * (ms - J2000)) / DAY / o.period + o.phase
      p.add(new V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(o.a * AU))
    }
    return p
  }
  if (o.pc) return star(o, ms)
  if (o.ra != null) return new V(NaN, NaN, NaN)
  const p = relative(o, ms)
  return o.parent
    ? p.add(
        relative(
          solar.find((x) => x.id === o.parent)!,
          ms,
        ),
      )
    : p
}
export function size(o: Obj) {
  if (o.r) return o.r
  if (o.t === '黑洞') return 1.2e8
  if (o === mw || o.src === 'MW') return 50000 * LY
  if (o.maj && o.pc) return (Math.tan((o.maj / 120) * DEG) * o.pc * PC) / (o.derived ? 1 + o.z : 1)
  return o.t === '恒星' ? 695700 : o.t === '系外行星' ? 6371 : o.t === '类星体' ? LY : 1000 * LY
}
export function fmt(n: number, digits = 3) {
  if (!Number.isFinite(n)) return '未知'
  if (Math.abs(n) >= 1e10 || (Math.abs(n) > 0 && Math.abs(n) < 0.001))
    return n.toExponential(6).replace(/\.?(0+)e/, 'e')
  return n.toLocaleString('en-US', { maximumFractionDigits: digits })
}
export function dist(km: number) {
  const [v, u] =
    km > PC * 1e6
      ? [km / PC / 1e6, 'Mpc']
      : km > LY * 0.01
        ? [km / LY, 'ly']
        : km > 1e7
          ? [km / AU, 'AU']
          : km < 1
            ? [km * 1000, 'm']
            : [km, 'km']
  return Number.isFinite(km) ? fmt(+Number(v).toPrecision(6), 4) + ' ' + u : '未知'
}
export function eclipses(ms: number) {
  const d = new Date(ms)
  return [A.SearchGlobalSolarEclipse(d), A.SearchLunarEclipse(d)].map((e, i) => ({
    ms: e.peak.date.getTime(),
    name:
      (i ? '月食' : '日食') +
      ' · ' +
      ({ total: '全食', annular: '环食', partial: '偏食', penumbral: '半影食' } as any)[e.kind],
  }))
}
