import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { parse } from 'csv-parse/sync'
import path from 'node:path'
import { createHash } from 'node:crypto'
const dir = process.argv[2] || 'raw',
  dest = 'public/data/'
const sb = {
  1: '谷神星',
  4: '灶神星',
  433: '爱神星',
  101955: '贝努',
  '1P': '哈雷彗星',
  '67P': '丘留莫夫－格拉西缅科彗星',
  136199: '阋神星',
  136108: '妊神星',
  136472: '鸟神星',
}
const urls = {
  'hyg.csv': 'https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv',
  'ngc.csv': 'https://raw.githubusercontent.com/mattiaverga/OpenNGC/master/database_files/NGC.csv',
  'add.csv': 'https://raw.githubusercontent.com/mattiaverga/OpenNGC/master/database_files/addendum.csv',
  'exo.csv': 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+*+from+pscomppars&format=csv',
  'gaia.csv':
    'https://gea.esac.esa.int/tap-server/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=csv&QUERY=SELECT+TOP+3000+source_id,ra,dec,parallax,parallax_error,pmra,pmdec,radial_velocity,phot_g_mean_mag,teff_gspphot,ra_error,dec_error,pmra_error,pmdec_error,radial_velocity_error,teff_gspphot_lower,teff_gspphot_upper,mh_gspphot,logg_gspphot+FROM+gaiadr3.gaia_source+WHERE+parallax%3E50+AND+parallax_over_error%3E10',
  'vizier.cfa.harvard.edu.tsv':
    'https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=VII/289/dr16q&-out.max=5000',
}
for (const s in sb)
  urls[s + '.json'] = 'https://ssd-api.jpl.nasa.gov/sbdb.api?sstr=' + s + '&phys-par=true&full-prec=true'
fs.mkdirSync(dir, { recursive: true })
fs.mkdirSync(dest, { recursive: true })
const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8')
const save = (name, o) => fs.writeFileSync(dest + name + '.json', JSON.stringify(o))
let sources = {}
for (const [f, url] of Object.entries(urls)) {
  const file = path.join(dir, f)
  if (!fs.existsSync(file))
    execFileSync(
      'curl',
      [
        ...(process.platform === 'win32' ? ['--ssl-revoke-best-effort'] : []),
        '-fLsS',
        '--retry',
        '2',
        url,
        '-o',
        file,
      ],
      { stdio: 'inherit' },
    )
  sources[f] = {
    url,
    download: fs.statSync(file).mtime,
    sha256: createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
  }
}
const num = (x) => (x != null && String(x).trim() !== '' && isFinite(+x) ? +x : undefined)
const csv = (f, delimiter = ',') =>
  parse(f === 'exo.csv' ? read(f).replace(/<[^>\n]+>/g, '') : read(f), {
    columns: true,
    skip_empty_lines: true,
    delimiter,
    bom: true,
  })
const small = Object.entries(sb).map(([s, n]) => {
  const { object, orbit, phys_par } = JSON.parse(read(s + '.json'))
  const d = phys_par.find((x) => x.name === 'diameter')
  const el = Object.fromEntries(orbit.elements.map((x) => [x.name, +x.value]))
  return {
    id: 'SPK ' + object.spkid,
    n,
    en: object.fullname,
    t: s.endsWith('P') ? '彗星' : s === '1' || +s >= 136000 ? '矮行星' : '小行星',
    src: 'SBDB',
    r: d ? +d.value / 2 : undefined,
    period: el.per,
    epoch: +orbit.epoch,
    el,
    orbit: object.orbit_id,
    ref: d?.ref,
    err: {
      r: num(d?.sigma) != null ? +d.sigma / 2 : undefined,
      ...Object.fromEntries(orbit.elements.map((x) => [x.name, num(x.sigma)])),
    },
  }
})
save('small', small)
const names = {
  70890: '比邻星',
  71683: '南门二 A',
  71681: '南门二 B',
  87937: '巴纳德星',
  32349: '天狼星',
  91262: '织女星',
  11767: '北极星',
  27989: '参宿四',
  24436: '参宿七',
  97649: '牛郎星',
  21421: '毕宿五',
  69673: '大角星',
}
const stars = [],
  other = [],
  featured = [],
  index = [],
  chunks = []
const pcLy = 3.261563777,
  rad = Math.PI / 180
for (const a of csv('hyg.csv')) {
  if (a.id === '0') continue
  const pc = +a.dist > 0 && +a.dist < 100000 ? +a.dist : undefined
  let id = 'HYG ' + a.id
  const o = {
    id,
    n: names[a.hip] || a.proper || (a.hip ? 'HIP ' + a.hip : a.gl || id),
    en: [a.proper, a.hip && 'HIP ' + a.hip, a.hd && 'HD ' + a.hd, a.gl, a.bf].filter(Boolean).join(' · '),
    t: '恒星',
    src: 'HYG',
    ra: +a.ra * 15,
    dec: +a.dec,
    pc,
    pmx: num(a.pmra),
    pmy: num(a.pmdec),
    rv: +a.rv ? +a.rv : undefined,
    mag: num(a.mag),
    abs: pc ? num(a.absmag) : undefined,
    spec: a.spect,
    lum: pc ? num(a.lum) : undefined,
    epoch: 2000,
  }
  ;(pc ? stars : other).push(o)
  if (names[a.hip]) featured.push(o)
}
for (const a of csv('gaia.csv')) {
  const id = 'Gaia DR3 ' + a.source_id
  const px = num(a.parallax)
  const o = {
    id,
    n: id,
    t: '恒星',
    src: 'Gaia',
    ra: +a.ra,
    dec: +a.dec,
    px,
    pc: px > 0 && px > 10 * a.parallax_error ? 1000 / px : undefined,
    mh: num(a.mh_gspphot),
    logg: num(a.logg_gspphot),
    era: num(a.ra_error),
    edec: num(a.dec_error),
    err: {
      px: num(a.parallax_error),
      pmx: num(a.pmra_error),
      pmy: num(a.pmdec_error),
      rv: num(a.radial_velocity_error),
      temp:
        a.teff_gspphot_upper && a.teff_gspphot_lower
          ? [+a.teff_gspphot_upper - a.teff_gspphot, +a.teff_gspphot_lower - a.teff_gspphot]
          : undefined,
    },
    pmx: num(a.pmra),
    pmy: num(a.pmdec),
    rv: num(a.radial_velocity),
    mag: num(a.phot_g_mean_mag),
    temp: num(a.teff_gspphot),
    epoch: 2016,
  }
  ;(o.pc ? stars : other).push(o)
}
const deep = {
  1: ['蟹状星云', 6500],
  13: ['武仙座球状星团', 25000],
  31: ['仙女座星系', 2500000],
  33: ['三角座星系', 3000000],
  42: ['猎户座星云', 1500],
  45: ['昴星团', 445],
  51: ['涡状星系', 31000000],
  57: ['环状星云', 2000],
  87: ['室女座 A', 54000000],
}
const angle = (x) =>
  x.split(':').reduce((s, v, i) => s + Math.abs(+v) / 60 ** i, 0) * (x.startsWith('-') ? -1 : 1)
function comoving(z) {
  let sum = 0
  for (let i = 0; i < 128; i++) sum += 1 / Math.sqrt(0.315 * (1 + (z * (i + 0.5)) / 128) ** 3 + 0.685)
  return (((299792.458 / 67.4) * z * sum) / 128) * 1e6
}
for (const a of [...csv('ngc.csv', ';'), ...csv('add.csv', ';')]) {
  if (!a.RA || !a.Dec || ['Dup', 'NonEx'].includes(a.Type)) continue
  const m = +a.M,
    d = deep[m],
    z = num(a.Redshift)
  const t =
    {
      G: '星系',
      GPair: '星系对',
      GGroup: '星系群',
      OCl: '疏散星团',
      GCl: '球状星团',
      PN: '行星状星云',
      RfN: '反射星云',
      SNR: '超新星遗迹',
      HII: '发射星云',
      'Cl+N': '星团与星云',
      Neb: '星云',
      DrkN: '暗星云',
    }[a.Type] || a.Type
  const o = {
    id: a.Name,
    n: d?.[0] || (m ? 'M' + m : a.Name),
    m: m || undefined,
    en: [m && 'M' + m, a.Name === 'NGC5866' && 'M102 候选（身份有争议）', a['Common names'], a.Identifiers]
      .filter(Boolean)
      .join(' · '),
    t,
    src: 'NGC',
    ra: angle(a.RA) * 15,
    dec: angle(a.Dec),
    pc: d ? d[1] / pcLy : z > 0.01 && t.startsWith('星系') ? comoving(z) : undefined,
    derived: !d && z > 0.01 && t.startsWith('星系'),
    z,
    mag: num(a['V-Mag']),
    maj: num(a.MajAx),
    min: num(a.MinAx),
    pa: num(a.PosAng),
    morph: a.Hubble,
    refs: a.Sources,
  }
  other.push(o)
  if (d) featured.push(o)
}
for (const line of read('vizier.cfa.harvard.edu.tsv').split('\n')) {
  if (!/^\d{6}\./.test(line)) continue
  const a = line.split('\t').map((x) => x.trim())
  if (+a[7] !== 1 || !(+a[8] > 0.01)) continue
  let id = 'SDSS J' + a[0]
  other.push({
    id,
    n: id,
    src: 'SDSS',
    t: '类星体',
    ra: +a[1],
    dec: +a[2],
    z: +a[8],
    ref: a[9] + ' MJD ' + a[4],
    mag: num(a[12]),
    err: { mag: num(a[17]) },
    pc: comoving(+a[8]),
    derived: true,
  })
}
for (const a of csv('exo.csv')) {
  const o = {
    id: a.pl_name,
    n: a.pl_name,
    en: [a.hip_name, a.hd_name, a.gaia_dr2_id].filter(Boolean).join(' · '),
    t: '系外行星',
    host: a.hostname,
    src: 'NASA',
    method: a.discoverymethod,
    year: a.disc_year,
    prov: a.pl_bmassprov,
    err: {},
    refs: {},
    limits: {},
  }
  for (const [k, f] of Object.entries({
    ra: 'ra',
    dec: 'dec',
    pc: 'sy_dist',
    re: 'pl_rade',
    me: 'pl_bmasse',
    period: 'pl_orbper',
    a: 'pl_orbsmax',
    e: 'pl_orbeccen',
    eq: 'pl_eqt',
  })) {
    o[k] = num(a[f])
    if (a[f + 'err1'] || a[f + 'err2']) o.err[k] = [num(a[f + 'err1']), num(a[f + 'err2'])]
    if (+a[f + 'lim']) o.limits[k] = +a[f + 'lim']
    if (a[f + '_reflink']) o.refs[k] = a[f + '_reflink'].replace(/<[^>]+>/g, '').trim()
  }
  if (o.pc <= 0 || o.limits.pc) o.pc = undefined
  if (o.re && !o.limits.re) o.r = o.re * 6378.1366
  if (o.me && !o.limits.me) o.mass = o.me * 5.97217e24
  other.push(o)
  if (['Proxima Cen b', 'TRAPPIST-1 e', 'Kepler-452 b', '51 Peg b'].includes(o.n)) featured.push(o)
}
function xyz(o) {
  const a = o.ra * rad,
    d = o.dec * rad,
    c = o.pc * Math.cos(d)
  return [c * Math.cos(a), o.pc * Math.sin(d), -c * Math.sin(a)]
}
function write(rows, kind) {
  const key = 'c' + chunks.length
  const chunk = { key, kind, count: rows.length }
  if (kind === 'stars') {
    const ps = rows.map(xyz)
    chunk.bounds = [0, 1, 2].map((i) => [Math.min(...ps.map((p) => p[i])), Math.max(...ps.map((p) => p[i]))])
  }
  chunks.push(chunk)
  save(key, rows)
  rows.forEach((o, j) =>
    index.push([o.id, o.n, o.t, o.src, o.en, o.pc, o.mass, o.r, o.spec, o.mag, o.ra, o.dec, key, j]),
  )
}
function split(rows) {
  if (rows.length <= 1600) return write(rows, 'stars')
  const ext = [0, 1, 2].map((i) => {
    let lo = Infinity,
      hi = -Infinity
    for (let o of rows) {
      const v = xyz(o)[i]
      lo = Math.min(lo, v)
      hi = Math.max(hi, v)
    }
    return hi - lo
  })
  const axis = ext.indexOf(Math.max(...ext))
  rows.sort((a, b) => xyz(a)[axis] - xyz(b)[axis])
  let mid = rows.length >> 1
  split(rows.slice(0, mid))
  split(rows.slice(mid))
}
stars.sort((a, b) => (a.mag ?? 99) - (b.mag ?? 99))
write(stars.splice(0, 6500), 'bright')
split(stars)
const distant = other.filter((x) => x.pc && (x.src === 'NGC' || x.src === 'SDSS')).sort((a, b) => a.pc - b.pc)
save(
  'cosmos',
  distant.map(({ id, n, t, pc, ra, dec, z, src, derived, m, maj }) => ({
    id,
    n,
    t,
    pc,
    ra,
    dec,
    z,
    src,
    derived,
    m,
    maj,
  })),
)
for (let i = 0; i < other.length; i += 500) write(other.slice(i, i + 500), 'objects')
save('featured', featured)
save('index', index)
const counts = {}
for (let r of index) counts[r[3]] = (counts[r[3]] || 0) + 1
if (!counts.SDSS || !counts.Gaia || !counts.HYG) throw Error('Missing catalog')
save('manifest', { version: Date.now(), sources, counts, chunks })
console.log(
  counts,
  chunks.length,
  featured.map((x) => x.n),
  distant.length,
)
