import {
  type Obj,
  angles,
  pos,
  dist,
  fmt,
  sources,
  links,
  sample,
  jd,
  AU,
  pcLy,
  solar,
  DAY,
  DEG,
} from './astro'
import { hash } from './art'
import type { Space } from './space'
export const esc = (s: any) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const row = (label: string, v: any, hint = '', source = '') =>
  '<div class="row" title="' +
  esc(source) +
  '"><span>' +
  esc(label) +
  '</span><strong>' +
  esc(v ?? '未知') +
  (hint ? '<small>' + esc(hint) + '</small>' : '') +
  '</strong></div>'
export function model(o: Obj, ms: number) {
  if (o.src === 'SIM') return '种子模拟 · 非观测'
  if (o.ra != null && !o.pc) return '距离未知 · 仅天球方向'
  if (o.el) return 'SBDB 根数 · 二体近似'
  if (o.src === 'NASA') return '宿主位置 · 相位未知'
  if (o.derived) return '红移推算 · 共动距离'
  if (o.src === 'MW') return '近似银心 · 模拟星盘'
  if (o.src === 'NGC') return 'NASA 距离约值 · 模拟结构'
  if (o.pc) return o.src === 'POS' ? '用户坐标' : '目录位置 · 线性传播'
  return sample(o.id, jd(ms)) ? 'JPL Horizons · 三次插值' : 'Astronomy Engine · 星历'
}
export function info(s: Space, o: Obj, tab: number) {
  const src = sources[o.src],
    p = pos(o, s.ms),
    d = s.eye.distanceTo(p),
    [a, b] = angles(p),
    real = o.src !== 'SIM',
    solarBody = solar.includes(o)
  const field = (k: string, l: string, unit = '', value = o[k], digits = 6, ref = src) => {
    if (o.id === '10' && ['spec', 'spin', 'mass'].includes(k)) ref = 'NASA Sun Fact Sheet'
    const er = o.err?.[k],
      lim = o.limits?.[k],
      val = typeof value === 'number' ? fmt(value, digits) : value
    const sigma =
      er == null
        ? ''
        : Array.isArray(er)
          ? er.map((x: any) => (x == null ? '?' : (x > 0 ? '+' : '') + fmt(x, 10))).join(' / ')
          : '± ' + fmt(er, 10)
    return row(
      l,
      value == null || value === ''
        ? '未知'
        : (lim === 1 ? '< ' : lim === -1 ? '> ' : '') + val + (unit ? ' ' + unit : ''),
      sigma,
      ref + (o.refs?.[k] ? ' · ' + o.refs[k] : ''),
    )
  }
  if (tab === 2) {
    const file = (
      {
        HYG: 'hyg.csv',
        Gaia: 'gaia.csv',
        NASA: 'exo.csv',
        NGC: 'ngc.csv',
        SDSS: 'vizier.cfa.harvard.edu.tsv',
      } as any
    )[o.src]
    const srcDate = s.manifest.sources[file]?.download
    return (
      '<div class="source"><b>' +
      esc(src) +
      '</b><p>' +
      esc(o.id) +
      ' · ' +
      esc(model(o, s.ms)) +
      '</p>' +
      (links[o.src]
        ? '<a target="_blank" rel="noopener" href="' + links[o.src] + '">打开原始目录 ↗</a>'
        : '') +
      (srcDate ? '<p>原文件取得于 ' + esc(srcDate.slice(0, 10)) + '</p>' : '') +
      (o.el
        ? '<p>解算编号 ' + esc(o.orbit) + ' · JD ' + o.epoch + ' TDB。长期外推会偏离实际轨道。</p>'
        : '') +
      (o.m && o.pc && !o.derived
        ? '<p><a target="_blank" href="https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-' +
          o.m +
          '/">NASA Hubble · M' +
          o.m +
          ' 距离 ↗</a></p>'
        : '') +
      (o.derived ? '<p>平直 ΛCDM 假设，H₀ = 67.4 km/s/Mpc，Ωₘ = 0.315。忽略本动和辐射。</p>' : '') +
      (o.tempC != null
        ? '<p><a target="_blank" href="https://science.nasa.gov/resource/solar-system-temperatures/">NASA · 平均温度约值</a>，巨行星取近似地球海平面气压层。</p>'
        : '') +
      (o.id === '10'
        ? '<p><a target="_blank" href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html">NASA Sun Fact Sheet · 质量、光谱及参考自转周期</a>。太阳存在较差自转。</p>'
        : '') +
      (o.id === '399'
        ? '<p><a target="_blank" href="https://science.nasa.gov/earth/facts/">NASA · 卫星</a>　<a target="_blank" href="https://www.nasa.gov/aeronautics/aeronautics-stem/bga/air-properties-definitions/">NASA · 大气</a></p>'
        : '') +
      (solarBody
        ? '<p><a href="https://ssd.jpl.nasa.gov/horizons/" target="_blank">Horizons</a> 2025–2030 年初 · 逐日采样，月球和木星每 6 小时。区间外与木卫使用 <a href="https://github.com/cosinekitty/astronomy" target="_blank">Astronomy Engine</a>。时间采用 TT 近似 TDB。</p>'
        : '') +
      (o.src === 'SAT'
        ? '<a href="https://ssd.jpl.nasa.gov/sats/elem/" target="_blank">JPL · 周期参考</a>'
        : '') +
      (o.ref ? '<p>' + esc(o.ref) + '</p>' : '') +
      (o.refs
        ? '<p>' +
          esc(
            typeof o.refs === 'string'
              ? o.refs
              : Object.entries(o.refs)
                  .map(([k, v]) => k + ' · ' + v)
                  .join(' / '),
          ) +
          '</p>'
        : '') +
      (o.src === 'NASA' ? '<p>质量与半径可能来自关系式。系统位置用于导航，表面与光照为示意。</p>' : '') +
      (o.src === 'Gaia' ? '<p>J2016.0 · 距离取高信噪视差倒数，未校正零点。G 星等。</p>' : '') +
      (o.src === 'HYG' ? '<p>J2000.0 · 目录径向速度零值按未知处理。未知运动分量不外推。</p>' : '') +
      '<p>' +
      (o.map
        ? '贴图合成 · Solar System Scope，CC BY 4.0。云图与灯光为示意。'
        : '视觉模型为模拟示意。未知半径采用导航图标尺度。结构种子 ' + hash(o.id)) +
      '</p><p>未单列出处的字段沿用主目录。空值表示本数据包无记录。</p><a href="' + import.meta.env.BASE_URL + 'credits.txt" target="_blank">数据、材质与软件署名 ↗</a></div>'
    )
  }
  if (tab === 1) {
    const v = solarBody
      ? pos(o, s.ms + 30000)
          .sub(pos(o, s.ms - 30000))
          .length() / 60
      : null
    const angular = o.r && d >= o.r ? (2 * Math.asin(o.r / d)) / DEG : null
    return (
      row('观测距离', dist(d), '', '相机到中心 · 几何计算') +
      (o.r ? row('角直径', angular != null ? fmt(angular, 7) + '°' : '未知', '', '球体几何计算') : '') +
      (solarBody ? row('日心距离', dist(p.length())) + row('日心速度', fmt(v!, 5) + ' km/s') : '') +
      (p.length() > 0 ? row('日心赤经', fmt(a, 6) + '°') + row('日心赤纬', fmt(b, 6) + '°') : '') +
      (o.ra != null ? field('ra', '目录赤经', '°', o.ra, 9) + field('dec', '目录赤纬', '°', o.dec, 9) : '') +
      (o.src === 'Gaia' ? field('era', 'σα*', 'mas') + field('edec', 'σδ', 'mas') : '') +
      (o.t === '恒星' && o.pc
        ? field('pmx', 'μα*', 'mas/yr') + field('pmy', 'μδ', 'mas/yr') + field('rv', '径向速度', 'km/s')
        : '') +
      (o.period ? field('period', '周期', 'd') : '') +
      (o.el
        ? ['a', 'e', 'i', 'w', 'om', 'ma']
            .map((k, i) =>
              field(
                k,
                ['半长轴', '偏心率', '轨道倾角', '近心点幅角', '升交点黄经', '平近点角'][i],
                i === 0 ? 'AU' : i > 1 ? '°' : '',
                o.el[k],
                9,
              ),
            )
            .join('')
        : '') +
      '<p class="note">J2000 赤道轴 · ' +
      esc(model(o, s.ms)) +
      '</p>'
    )
  }
  if (o.src === 'POS') return field('ra', '赤经', '°') + field('dec', '赤纬', '°') + field('pc', '距离', 'pc')
  const distance =
    o.ra != null
      ? field(
          'pc',
          o.derived ? '共动距离' : '目录距离',
          'pc',
          o.pc && o.src === 'NGC' ? '≈ ' + fmt(+o.pc.toPrecision(3)) : o.pc,
          o.derived ? 0 : 5,
        ) + row('折合光年', o.pc ? '≈ ' + fmt(+(o.pc * pcLy).toPrecision(o.derived ? 3 : 5)) + ' ly' : '未知')
      : ''
  if (o.src === 'NASA')
    return (
      '<p>质量与半径可能含估算值 · 详见来源</p>' +
      field('host', '宿主恒星') +
      field('me', '质量', 'M⊕') +
      field('prov', '质量类型') +
      field('re', '半径', 'R⊕') +
      field('period', '公转周期', 'd') +
      field('a', '半长轴', 'AU') +
      field('e', '偏心率') +
      field('eq', '平衡温度', 'K') +
      field('method', '探测方式') +
      field('year', '发现年份') +
      distance
    )
  if (o.t === '恒星')
    return (
      distance +
      field('spec', '光谱类型') +
      field('temp', '有效温度', 'K') +
      (o.src === 'Gaia' ? field('mh', '金属丰度', 'dex') + field('logg', 'log g', 'dex') : '') +
      field('lum', '光度', 'L☉') +
      field('px', '视差', 'mas') +
      field('mag', o.src === 'Gaia' ? 'G 星等' : '视星等', 'mag') +
      field('abs', '绝对星等', 'mag') +
      field('r', '半径', 'km') +
      field('mass', '质量', 'kg') +
      field('spin', '自转周期', 'd') +
      (!real ? field('seed', '随机种子') : '')
    )
  if (o.ra != null || o.t === '黑洞')
    return (
      distance +
      field('morph', '形态') +
      field('maj', '长轴', '′') +
      field('min', '短轴', '′') +
      field('mag', o.src === 'SDSS' ? 'r 星等' : 'V 星等', 'mag') +
      field('z', '红移') +
      field('mass', '质量', 'kg') +
      field('stars', '恒星数') +
      (!real ? field('seed', '随机种子') : '')
    )
  return (
    field(
      'r',
      '平均半径',
      'km',
      o.r,
      6,
      o.src === 'SBDB' && o.t === '矮行星' && o.n !== '谷神星' ? sources.JPL : src,
    ) +
    field('mass', '质量', 'kg') +
    field('density', '平均密度', 'g/cm³') +
    field('g', '赤道重力', 'm/s²') +
    field('spin', '自转周期', 'd', o.spin, 8) +
    (o.y ? field('y', '公转周期', 'yr', o.y, 8) : field('period', '公转周期', 'd')) +
    (o.id === '399'
      ? row('大气组成', 'N₂ 78% · O₂ 21%', '', 'NASA · Air Properties') +
        row('天然卫星', '1', '', 'NASA · Earth Facts')
      : field('host', '环绕天体', '', o.host || solar.find((x) => x.id === o.parent)?.n || '太阳')) +
    (o.tempC != null
      ? field('tempC', '平均温度', '°C', '≈ ' + o.tempC, 0, 'NASA Solar System Temperatures')
      : field('temp', '温度', 'K')) +
    (!real ? field('seed', '随机种子') : '')
  )
}
