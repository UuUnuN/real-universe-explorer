import { music } from './music'
import './style.css'
import {
  Music,
  createElement,
  Search,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  MapPin,
  Settings2,
  Maximize,
  Minimize,
  HelpCircle,
  Star,
  Clock3,
  Orbit,
  PanelLeft,
  PanelRight,
  Globe2,
  Route,
  Ruler,
  Map as MapIcon,
  Navigation,
  Lock,
  Unlock,
  X,
  Focus,
  Pause,
  Play,
  FastForward,
  Rewind,
  RotateCcw,
  CalendarDays,
  EyeOff,
  Eye,
  SlidersHorizontal,
  ArrowUpRight,
  Crosshair,
  Sun,
  Galaxy,
  Stars,
  History,
  LocateFixed,
  Telescope,
  Check,
  Layers,
  Radio,
  Plus,
  Minus,
  MousePointer2,
  Compass,
  ArrowLeftRight,
} from 'lucide'
import { Space, sims } from './space'
import {
  solar,
  earth,
  mw,
  pos,
  angles,
  size,
  dist,
  fmt,
  DEG,
  AU,
  LY,
  PC,
  DAY,
  pcLy,
  dir,
  sources,
  setTable,
  eclipses,
  type Obj,
} from './astro'
import { get, search } from './cache'
import { info, model, esc, row } from './info'
const $ = (id: string) => document.getElementById(id)!
const el = <T extends HTMLElement>(id: string) => $(id) as T
const input = (id: string) => el<HTMLInputElement>(id)
const icon = (i: any, n = 17) => {
  const e = createElement(i)
  e.setAttribute('width', '' + n)
  e.setAttribute('height', '' + n)
  e.setAttribute('stroke-width', '1.7')
  return e.outerHTML
}
const btn = (id: string, i: any, title: string, text = '', cls = '') =>
  '<button id="' +
  id +
  '" title="' +
  title +
  '" aria-label="' +
  title +
  '" class="' +
  cls +
  '">' +
  icon(i) +
  text +
  '</button>'
const action = (id: string, f: () => void) => ($(id).onclick = f)
const utc = (ms: number) =>
  new Date(ms).toISOString().slice(0, 19).replace('T', ' ')
const main = async () => {
  const manifest = await get('manifest')
  const [small, known, table] = await Promise.all([
    get('small'),
    get('featured'),
    get('horizons').catch(() => null),
  ])
  if (table) setTable(table)
  for (const o of small) {
    const map: any = {
      妊神星: [715, null],
      鸟神星: [714, 7],
      阋神星: [1200, 50],
    }
    if (map[o.n]) {
      ;[o.r, o.err.r] = map[o.n]
      o.ref = '半径 · JPL Planetary Physical Parameters'
    }
  }
  solar.push(...small)
  const space = new Space(known, manifest)
  const basic: Obj[] = [...solar, ...known, mw, ...sims]
  let saved: Obj[] = JSON.parse(localStorage.rueFav || '[]'),
    recent: Obj[] = JSON.parse(localStorage.rueHist || '[]')
  let navTab = 0,
    infoTab = 0,
    measure = false,
    pane = '',
    toastTimer = 0
  let opened = new Set([0]),
    active = earth,
    comparison = solar[10]
  const toast = (msg: string) => {
    $('toast').textContent = msg
    $('toast').hidden = false
    clearTimeout(toastTimer)
    toastTimer = window.setTimeout(() => ($('toast').hidden = true), 3200)
  }
  $('ui').innerHTML = `
 <header>
 <div class="brand"><svg width="43" height="43" viewBox="0 0 48 48" fill="none"><defs><linearGradient id="grad" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#98fbff"/><stop offset="1" stop-color="#378fff"/></linearGradient></defs><circle cx="24" cy="24" r="14.7" stroke="url(#grad)" stroke-width="2.4"/><path d="M11 27C-3 43 14 38 28 28S56 4 35 14" stroke="url(#grad)" stroke-width="2.8" stroke-linecap="round"/><circle cx="16" cy="10.5" r="3.1" fill="#d2fcff"/></svg>
 <div>寰宇探索者<small>REAL UNIVERSE</small></div></div>
 <div class="searchbar">${icon(Search, 18)}<input id="q" autocomplete="off" placeholder="搜索天体名称、编号或坐标" aria-label="搜索天体"><kbd>/</kbd>${btn('filters', SlidersHorizontal, '高级筛选')}</div>
 <div id="location"></div>
 <div class="tools">${btn('music', Music, '背景音乐 · M')}${btn('maps', MapIcon, '宇宙地图', '地图')}${btn('measure', Ruler, '测量工具', '测量')}<i></i>${btn('settings', Settings2, '显示设置')}${btn('help', HelpCircle, '使用帮助')}${btn('full', Maximize, '全屏')}</div>
 </header>
 <div class="glass" id="musicPanel" hidden></div><aside id="left" class="glass"><div class="bar"><strong>${icon(Orbit, 19)}宇宙导航</strong>${btn('fold', PanelLeft, '收起导航')}</div><nav id="tabs"></nav><section id="nav"></section></aside>
 <div class="restore" id="openleft" hidden>${btn('reopen', PanelLeft, '宇宙导航')}</div>
 <aside id="right" class="glass"></aside><div class="restore" id="openright" hidden>${btn('detail', PanelRight, '天体信息')}</div>
 <div id="hint"></div><div id="reticle" hidden>＋</div><div id="hud"><span></span><div id="coords"></div></div>
 <footer class="glass">
 <div id="timeBlock">${btn('date', CalendarDays, '设置日期与食预测')}<button id="utc"></button></div>
 <div id="playback">${btn('rev', Rewind, '倒放或加快倒放')}${btn('pause', Pause, '暂停或播放')}${btn('ff', FastForward, '正放或加快正放')}<button id="rate"></button>${btn('now', RotateCcw, '恢复实时')}</div>
 <div class="ruler"><input aria-label="时间轴" type="range" min="-365" max="365" value="0" id="timeline"><div><span>−1 年</span><span>时间轴</span><span>+1 年</span></div></div>
 <div class="speed">${icon(Navigation, 16)}<div><small>飞行速度</small><button id="speed"></button></div></div>
 <div class="mode">${icon(Compass, 18)}<select id="mode" aria-label="相机模式"><option value="环绕">环绕视角</option><option value="自由">自由飞行</option><option>第一人称</option><option>第三人称</option><option value="地表">地表视角</option></select></div>
 ${btn('hide', EyeOff, '隐藏界面 · H')}
 </footer>
 <div id="searchPanel" class="glass" hidden><div id="options" hidden></div><div id="results"></div></div>
 <div id="modal" hidden><article class="glass"><div class="bar"><strong id="title"></strong>${btn('close', X, '关闭')}</div><section id="body"></section></article></div>
 <div id="toast" hidden></div>`
  $('loading').remove()
  music($('musicPanel'), $('music'), toast)
  const left = (show: boolean) => {
    $('left').hidden = !show
    $('openleft').hidden = show
    if (show && innerWidth < 740) right(false)
  }
  const right = (show: boolean) => {
    $('right').hidden = !show
    $('openright').hidden = show
    if (show && innerWidth < 740) left(false)
  }
  action('fold', () => left(false))
  action('reopen', () => left(true))
  action('detail', () => right(true))
  if (innerWidth < 980) left(false)
  if (innerWidth < 740) right(false)
  function thumb(o: Obj) {
    return o.map
      ? '<b class="thumb t' +
          o.id +
          '" style="background-image:url(' +
          import.meta.env.BASE_URL +
          'maps/' +
          o.map +
          '.jpg)"></b>'
      : icon(
          o.t === '恒星'
            ? Sun
            : o.t.includes('星系')
              ? Galaxy
              : o.t.includes('行星')
                ? Globe2
                : Stars,
          17,
        )
  }
  const list = (os: Obj[], detail = false) =>
    os
      .map(
        (o, i) =>
          '<button data-i="' +
          i +
          '" class="obj ' +
          (o.id === active.id ? 'selected' : '') +
          '">' +
          thumb(o) +
          '<span>' +
          esc(o.n) +
          (detail ? '<small>' + esc(o.en || o.id) + '</small>' : '') +
          '</span>' +
          (detail
            ? '<em>' + esc(o.t) + ' · ' + esc(o.src) + '</em>'
            : o.id === active.id
              ? '<u></u>'
              : o.en && o.map
                ? '<em>' + esc(o.en) + '</em>'
                : '') +
          '</button>',
      )
      .join('')
  function bind(parent: HTMLElement, os: Obj[], f: (o: Obj) => void) {
    parent
      .querySelectorAll<HTMLElement>('[data-i]')
      .forEach((e) => (e.onclick = () => f(os[+e.dataset.i!])))
  }
  function navigation() {
    $('tabs').innerHTML = [
      ['目录', Layers],
      ['收藏', Star],
      ['历史', History],
    ]
      .map(([l, i], j) =>
        btn('tab' + j, i, l as string, l as string, navTab === j ? 'on' : ''),
      )
      .join('')
    ;[0, 1, 2].forEach((j) =>
      action('tab' + j, () => {
        navTab = j
        navigation()
      }),
    )
    if (navTab) {
      const os = navTab === 1 ? saved : recent
      $('nav').innerHTML = list(os) || '<p>暂无记录</p>'
      bind($('nav'), os, (o) => choose(o, true))
      return
    }
    const groups: [string, any, Obj[]][] = [
      [
        '太阳系',
        Orbit,
        [...solar.slice(0, 4), solar[10], ...solar.slice(4, 10)],
      ],
      ['卫星与小天体', Route, solar.slice(11)],
      [
        '邻近与亮恒星',
        Stars,
        known
          .filter((o: Obj) => o.src === 'HYG')
          .sort((a: Obj, b: Obj) => a.pc - b.pc),
      ],
      ['系外行星', Globe2, known.filter((o: Obj) => o.host)],
      [
        '银河系与深空',
        Galaxy,
        [mw, ...known.filter((o: Obj) => o.src === 'NGC')],
      ],
      ['程序化模拟', Layers, sims],
    ]
    $('nav').innerHTML = groups
      .map(
        ([name, i, os], j) =>
          '<div class="group"><button class="folder" id="g' +
          j +
          '">' +
          icon(opened.has(j) ? ChevronDown : ChevronRight, 14) +
          icon(i, 17) +
          name +
          '</button><div id="l' +
          j +
          '">' +
          (opened.has(j) ? list(os) : '') +
          '</div></div>',
      )
      .join('')
    groups.forEach(([, , os], j) => {
      action('g' + j, () => {
        opened.has(j) ? opened.delete(j) : opened.add(j)
        navigation()
        $('g' + j).scrollIntoView({ block: 'nearest' })
      })
      bind($('l' + j), os, (o) => choose(o, true))
    })
  }
  function details() {
    const o = active,
      fav = saved.some((v) => v.id === o.id),
      sim = o.src === 'SIM'
    const sub = o.en?.split(' · ')[0] || o.id
    const lock = space.anchor?.id === o.id && space.locked
    $('right').innerHTML =
      `<div class="bar"><strong>${icon(Focus, 18)}天体信息</strong><div>${btn('fav', Star, '收藏', '', fav ? 'fav' : '')}${btn('uninfo', X, '关闭')}</div></div>
 <div class="name"><h1>${esc(o.n)} <small>${sub !== o.n ? esc(sub) : ''}</small></h1>
 <div class="tags"><span class="${sim ? 'sim' : ''}">${sim ? '程序模拟' : o.src === 'POS' ? '指定坐标' : '真实天体'}</span><em>${esc(o.t)}</em><em>${esc(o.src === 'JPL' || o.src === 'SAT' ? 'NAIF ' + o.id : o.src)}</em></div></div>
 <div id="itabs">${['物理参数', '坐标轨道', '数据来源'].map((t, i) => '<button id="it' + i + '" class="' + (i === infoTab ? 'on' : '') + '">' + t + '</button>').join('')}</div>
 <section id="params">${info(space, o, infoTab)}</section>
 <div class="caption">${icon(Radio, 14)}<span id="model">${esc(model(o, space.ms))}${solar.includes(o) && !o.map ? ' · 模拟外观' : ''}</span></div>
 <div class="actions">${btn('goto', Navigation, '飞往目标', o.ra != null && !o.pc ? '定位方向' : '飞往目标', 'primary')}${btn('lock', lock ? Lock : Unlock, '锁定或解锁目标', lock ? '已锁定' : '锁定', lock ? 'locked' : '')}</div>`
    action('fav', () => {
      saved = fav ? saved.filter((v) => v.id !== o.id) : [o, ...saved]
      localStorage.rueFav = JSON.stringify(saved)
      details()
      navigation()
    })
    action('uninfo', () => right(false))
    action('goto', () => choose(o, true))
    action('lock', () => {
      if (!isFinite(pos(o, space.ms).x))
        return toast('没有可靠距离，仅允许定位天球方向')
      if (lock) space.free()
      else {
        space.anchor = o
        space.setMode('环绕')
      }
      details()
    })
    ;[0, 1, 2].forEach((i) =>
      action('it' + i, () => {
        infoTab = i
        details()
      }),
    )
  }
  function choose(o: Obj, fly: boolean) {
    if (o.chunk) {
      get(o.chunk)
        .then((rows) => choose(rows[o.slot], fly))
        .catch(() => toast('此区域未缓存'))
      return
    }
    close()
    if (measure) {
      comparison = o
      measure = false
      tools()
      return
    }
    if (active.id !== o.id) infoTab = 0
    active = o
    space.target = o
    right(true)
    $('reticle').hidden = !(fly && o.ra != null && (!o.pc || o.src === 'POS'))
    if (fly) {
      recent = [o, ...recent.filter((v) => v.id !== o.id)].slice(0, 40)
      localStorage.rueHist = JSON.stringify(recent)
      space.go(o)
      if (o.ra != null && !o.pc) toast('距离未知，已转向目录方向，未移动相机')
      if (o.src === 'NASA') toast('定位至宿主系统 · 行星表面为示意')
    }
    navigation()
    details()
  }
  space.selected = (o, fly) => {
    if (o.src === 'SDSS' || (o.src === 'NGC' && !o.refs))
      search(new URLSearchParams({ q: o.id }))
        .then((rows) => choose(rows.find((x) => x.id === o.id) || o, fly))
        .catch(() => choose(o, fly))
    else choose(o, fly)
  }
  space.change = () => {
    input('mode').value = space.mode
    details()
  }
  function close() {
    pane = ''
    $('modal').hidden = true
    $('searchPanel').hidden = true
    input('q').blur()
  }
  function modal(title: string, html: string, key: string) {
    close()
    pane = key
    $('modal').hidden = false
    $('title').textContent = title
    $('body').innerHTML = html
  }
  action('close', close)
  $('modal').onclick = (e) => {
    if (e.target === $('modal')) close()
  }
  function clean() {
    document.body.classList.toggle('clean')
  }
  action('hide', clean)
  document.addEventListener('dblclick', () => {
    if (document.body.classList.contains('clean')) clean()
  })
  action('full', async () => {
    try {
      if (!document.fullscreenElement)
        await document.documentElement.requestFullscreen()
      else await document.exitFullscreen()
    } catch {
      toast('当前浏览器限制全屏，请使用 F11')
    }
  })
  document.onfullscreenchange = () =>
    ($('full').innerHTML = icon(
      document.fullscreenElement ? Minimize : Maximize,
    ))
  action('help', () =>
    modal(
      '操作指南',
      `<div class="help">
 ${[
   ['左键拖动', '环绕目标或旋转视角'],
   ['滚轮', '靠近或远离目标'],
   ['单击 / 双击', '查看资料 / 飞往目标'],
   ['W A S D', '前后与左右平移'],
   ['Q / E', '下降 / 上升'],
   ['Shift', '加速六倍'],
   ['− / +', '调整飞行速度'],
   ['空格', '暂停或继续时间'],
   ['/', '搜索天体'],
   ['H', '隐藏或恢复界面'],
   ['Esc', '关闭面板或停止飞行'],
 ]
   .map(([a, b]) => row(a, b))
   .join('')}
 <p>触屏可单指旋转、双指缩放。地表模式沿切线观察。第一人称朝外，第三人称保留视角并跟随目标平移。环绕模式始终朝向目标。</p>
 <p>所有图像、光晕、星盘和颜色均为可视化。仅目录数据用于真实天体的位置或方向。星点有最小可见尺寸。点击数据来源查看出处。</p>
 <p>${Object.entries(manifest.counts)
   .map(([k, n]) => k + ' ' + n)
   .join(
     '　',
   )}</p><a href="${import.meta.env.BASE_URL}credits.txt" target="_blank">数据与软件署名 ↗</a></div>`,
      'help',
    ),
  )
  const speeds = [
    -31557600, -2592000, -86400, -3600, -60, -1, -0.1, 0, 0.1, 1, 60, 3600,
    86400, 2592000, 31557600,
  ]
  const rates = [
    '−1 年',
    '−30 天',
    '−1 天',
    '−1 时',
    '−1 分',
    '−1×',
    '−0.1×',
    '暂停',
    '0.1×',
    '1×',
    '1 分',
    '1 时',
    '1 天',
    '30 天',
    '1 年',
  ]
  let prev = 1
  function rate(r: number) {
    if (space.rate) prev = space.rate
    space.rate = r
    $('pause').innerHTML = icon(r ? Pause : Play)
    $('rate').textContent = rates[speeds.indexOf(r)]
  }
  action('pause', () => rate(space.rate ? 0 : prev))
  action('ff', () =>
    rate(
      space.rate <= 0
        ? 1
        : speeds[Math.min(14, speeds.indexOf(space.rate) + 1)],
    ),
  )
  action('rev', () =>
    rate(
      space.rate >= 0
        ? -1
        : speeds[Math.max(0, speeds.indexOf(space.rate) - 1)],
    ),
  )
  function date(ms: number) {
    if (!isFinite(ms) || ms < Date.UTC(1600, 0) || ms > Date.UTC(2600, 0))
      return toast('日期范围为 1600–2600 年')
    const a = space.anchor
    if (a) space.eye.add(pos(a, ms).sub(pos(a, space.ms)))
    space.ms = ms
    details()
  }
  action('now', () => {
    date(Date.now())
    rate(1)
  })
  let base = space.ms
  input('timeline').onpointerdown = () => (base = space.ms)
  input('timeline').oninput = () =>
    date(base + Number(input('timeline').value) * DAY)
  input('timeline').onchange = () => {
    input('timeline').value = '0'
    base = space.ms
  }
  function timeDialog() {
    const ev = eclipses(space.ms)
    modal(
      '模拟时间 · UTC',
      `<div class="inline"><input id="when" type="datetime-local" step="1" value="${utc(space.ms).replace(' ', 'T')}"><button class="primary" id="apply">设定</button></div><h3>每秒推进</h3><div class="rates">${rates.map((r, i) => '<button id="rt' + i + '" class="' + (space.rate === speeds[i] ? 'on' : '') + '">' + r + '</button>').join('')}</div><h3>下一次食甚 · 全球预报</h3>${ev.map((e, i) => '<button id="ev' + i + '" class="event">' + e.name + '<span>' + utc(e.ms) + '</span>' + icon(ArrowUpRight) + '</button>').join('')}<p>由 Astronomy Engine 预测，点击跳至食甚并暂停。可见范围取决于地理位置。</p>`,
      'date',
    )
    action('apply', () => {
      date(Date.parse(input('when').value + 'Z'))
      close()
    })
    speeds.forEach((r, i) =>
      action('rt' + i, () => {
        rate(r)
        close()
      }),
    )
    ev.forEach((e, i) =>
      action('ev' + i, () => {
        date(e.ms)
        rate(0)
        close()
      }),
    )
  }
  for (const id of ['rate', 'date', 'utc']) action(id, timeDialog)
  function settings() {
    const items: any = {
      lines: '轨道线',
      labels: '天体名称',
      stars: '实测恒星点云',
      back: '银河背景合成图',
      air: '地球大气散射',
      clouds: '地球模拟云层',
      art: '星系与星云模拟结构',
      sim: '程序化天体 · SIM',
      auto: '自动调整飞行速度',
    }
    modal(
      '显示与飞行',
      Object.entries(items)
        .map(
          ([k, t]) =>
            '<label class="switch">' +
            t +
            '<input type="checkbox" id="' +
            k +
            '" ' +
            (space.settings[k] ? 'checked' : '') +
            '></label>',
        )
        .join('') +
        '<div class="inline">' +
        btn('slower', Minus, '减速') +
        '<span id="mult">' +
        space.speed +
        ' ×</span>' +
        btn('faster', Plus, '加速') +
        '</div><p>关闭自动调速时，基准速度为 10 km/s。渲染按帧率自动调节分辨率。</p>',
      'settings',
    )
    Object.keys(items).forEach(
      (k) =>
        (input(k).onchange = () => {
          space.settings[k] = input(k).checked
          if (k === 'sim' && !space.settings.sim && active.src === 'SIM')
            choose(earth, true)
        }),
    )
    action('slower', () => speed(0.5))
    action('faster', () => speed(2))
  }
  function speed(k: number) {
    space.speed = Math.min(1024, Math.max(1 / 1024, space.speed * k))
    if ($('mult')) $('mult').textContent = space.speed + ' ×'
  }
  action('settings', settings)
  action('speed', settings)
  input('mode').onchange = () => {
    const m = input('mode').value
    if (m === '地表' && !active.r) {
      toast('此天体没有可靠半径')
      input('mode').value = space.mode
      return
    }
    space.setMode(m)
  }
  rate(1)
  navigation()
  details()

  const flds = [
    ['pc', '距离 pc'],
    ['mass', '质量 kg'],
    ['r', '半径 km'],
    ['mag', '星等'],
    ['ra', '赤经 °'],
    ['dec', '赤纬 °'],
  ]
  $('options').innerHTML =
    '<div class="inline"><select id="type"><option value="">全部分类</option>' +
    [
      '恒星',
      '行星',
      '卫星',
      '矮行星',
      '小行星',
      '彗星',
      '系外行星',
      '星系',
      '类星体',
      '行星状星云',
      '星团与星云',
      '反射星云',
      '球状星团',
      '疏散星团',
      '超新星遗迹',
    ]
      .map((t) => '<option>' + t + '</option>')
      .join('') +
    '</select><input id="spec" placeholder="光谱前缀，如 G2"></div>' +
    flds
      .map(
        ([k, l]) =>
          '<div class="inline"><span>' +
          l +
          '</span><input id="' +
          k +
          'min" type="number" placeholder="最小值"><input id="' +
          k +
          'max" type="number" placeholder="最大值"></div>',
      )
      .join('') +
    '<button id="reset">清空筛选</button>'
  let job = 0,
    results: Obj[] = [],
    timer = 0
  async function query() {
    const num = ++job,
      word = input('q').value.trim()
    const p = new URLSearchParams({ q: word })
    if (!$('options').hidden)
      $('options')
        .querySelectorAll<HTMLInputElement>('input,select')
        .forEach((e) => {
          if (e.value) p.set(e.id, e.value)
        })
    const xy = word.split(/[,，\s]+/).map(Number)
    if (
      [2, 3].includes(xy.length) &&
      xy.every(Number.isFinite) &&
      xy[0] >= 0 &&
      xy[0] < 360 &&
      Math.abs(xy[1]) <= 90 &&
      (!xy[2] || xy[2] > 0)
    ) {
      results = [
        {
          id: 'J2000 ' + word,
          n: '指定坐标',
          t: xy[2] ? '空间位置' : '天球方向',
          src: 'POS',
          ra: xy[0],
          dec: xy[1],
          pc: xy[2] || undefined,
        },
      ]
      drawResults('J2000 · 赤经 °，赤纬 °，可选距离 pc')
      return
    }
    const os = basic.filter((o) => {
      if (
        ![o.id, o.n, o.en, o.t, o.src]
          .join(' ')
          .toLowerCase()
          .replaceAll(' ', '')
          .includes(word.toLowerCase().replaceAll(' ', ''))
      )
        return false
      if (
        (p.get('type') && p.get('type') !== o.t) ||
        (p.get('spec') &&
          !o.spec?.toLowerCase().startsWith(p.get('spec')!.toLowerCase()))
      )
        return false
      for (const [k] of flds) {
        let v = o[k]
        if (solar.includes(o)) {
          const loc = pos(o, space.ms)
          if (k === 'pc') v = loc.length() / PC
          if (['ra', 'dec'].includes(k) && loc.length())
            v = angles(loc)[k === 'ra' ? 0 : 1]
        }
        if (
          (p.has(k + 'min') && !(v >= +p.get(k + 'min')!)) ||
          (p.has(k + 'max') && !(v <= +p.get(k + 'max')!))
        )
          return false
      }
      return true
    })
    if (!word && p.size === 1) {
      results = [
        earth,
        solar[10],
        solar[0],
        solar[6],
        ...known.filter((x: Obj) => [31, 42].includes(x.m) || x.n === '比邻星'),
        mw,
      ]
      drawResults('常用目标 · 也可输入赤经、赤纬与距离，例如 83.82, -5.39, 460')
      return
    }
    let extra: Obj[] = [],
      note = '按名称、目录号或分类查询'
    try {
      results = os
      drawResults('正在查询目录…')
      extra = await search(p)
    } catch (e) {
      note = '离线 · 仅本地匹配'
    }
    if (num !== job) return
    results = [...new Map([...os, ...extra].map((o) => [o.id, o])).values()]
      .sort((a, b) => +[b.n, b.id].includes(word) - +[a.n, a.id].includes(word))
      .slice(0, 50)
    drawResults(note + ' · 最多 50 条')
  }
  function drawResults(note: string) {
    $('results').innerHTML =
      '<p>' + note + '</p>' + (list(results, true) || '<p>没有匹配项目</p>')
    bind($('results'), results, (o) => {
      input('q').value = ''
      choose(o, true)
    })
  }
  function find() {
    clearTimeout(timer)
    $('searchPanel').hidden = false
    timer = window.setTimeout(query, 130)
  }
  input('q').onfocus = find
  input('q').oninput = find
  $('options').oninput = find
  action('filters', () => {
    $('options').hidden = !$('options').hidden
    input('q').focus()
    find()
  })
  action('reset', () => {
    $('options')
      .querySelectorAll<HTMLInputElement>('input,select')
      .forEach((e) => (e.value = ''))
    find()
  })
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as HTMLElement).closest('#searchPanel,.searchbar')) {
      $('searchPanel').hidden = true
      measure = false
    }
  })
  document.addEventListener('keydown', async (e) => {
    if (e.key === 'Escape') {
      measure = false
      if (pane || !$('searchPanel').hidden) close()
      else if (space.flight) space.free()
      else document.body.classList.remove('clean')
      return
    }
    if (e.target === input('q') && e.key === 'Enter') {
      clearTimeout(timer)
      await query()
      if (results[0]) {
        input('q').value = ''
        choose(results[0], true)
      }
      return
    }
    if ((e.target as HTMLElement).matches('input,select,textarea') || pane)
      return
    if (e.code === 'Space') {
      e.preventDefault()
      $('pause').click()
    }
    if (e.key === '/') {
      e.preventDefault()
      input('q').focus()
    }
    if (e.code === 'KeyH') clean()
    if (e.key === '-') speed(0.5)
    if (['+', '='].includes(e.key)) speed(2)
  })
  function tools() {
    const a = active,
      b = comparison,
      ms = space.ms,
      d = pos(a, ms).distanceTo(pos(b, ms))
    const format = (x: any, u: string) =>
      x != null ? fmt(x, 5) + ' ' + u : '未知'
    const entries = [
      ...new Map(
        [b, ...basic, ...recent, ...saved].map((o) => [o.id, o]),
      ).values(),
    ]
    modal(
      '天文测量',
      `<div class="inline"><b>${esc(a.n)}</b>${icon(ArrowLeftRight)}<select id="compare">${entries.map((o) => '<option>' + esc(o.n) + '</option>').join('')}</select></div>
 <button id="other">从全局目录选择第二个天体 ${icon(Search)}</button>
 ${row('中心间距', a.host && b.host === a.host ? '同一宿主 · 相位未知' : dist(d))}
 ${row('直径 A / B', format(a.r ? 2 * a.r : null, 'km') + ' / ' + format(b.r ? 2 * b.r : null, 'km'))}
 ${row('质量 A / B', format(a.mass, 'kg') + ' / ' + format(b.mass, 'kg'))}
 ${row('星等 A / B', format(a.mag, 'mag') + ' / ' + format(b.mag, 'mag'))}
 ${row(
   '几何视角 A / B',
   [a, b]
     .map((o) => {
       const v = space.eye.distanceTo(pos(o, ms))
       return o.r && v > o.r
         ? fmt((2 * Math.asin(o.r / v)) / DEG, 7) + '°'
         : o.maj
           ? o.maj + '′'
           : '未知'
     })
     .join(' / '),
 )}
 <p>模拟时刻快照。星等按原目录波段列出。系外行星只量至宿主，红移样本使用共动坐标，目录差异可能影响结果。</p>
 <h3>距离换算</h3><div class="inline"><input id="val" type="number" value="1"><select id="units"><option>AU</option><option>km</option><option>ly</option><option>pc</option></select></div><div id="out"></div>`,
      'tools',
    )
    input('compare').onchange = () => {
      comparison = entries[el<HTMLSelectElement>('compare').selectedIndex]
      tools()
    }
    action('other', () => {
      close()
      measure = true
      input('q').value = ''
      input('q').focus()
      toast('选择比较对象 · Esc 取消')
    })
    const u: any = { AU, km: 1, ly: LY, pc: PC }
    const calc = () => {
      $('out').innerHTML = Object.keys(u)
        .map((k) =>
          row(
            k,
            fmt((+input('val').value * u[input('units').value]) / u[k], 10),
          ),
        )
        .join('')
    }
    input('val').oninput = calc
    input('units').onchange = calc
    calc()
  }
  action('measure', tools)
  async function maps(i = 0) {
    const views: [string, number, Obj][] = [
      ['太阳系', 42 * AU, solar[0]],
      ['近邻恒星', 20 * LY, solar[0]],
      ['银河系', 70000 * LY, mw],
      ['本星系群', 4e6 * LY, solar[0]],
      ['星系团尺度', 2.5e8 * LY, solar[0]],
      ['可观测宇宙', 46.5e9 * LY, solar[0]],
    ]
    const [name, r, center] = views[i]
    modal(
      '尺度地图 · ' + name,
      '<div class="rates mapbuttons">' +
        views
          .map(
            ([v], j) =>
              '<button id="view' +
              j +
              '" class="' +
              (i === j ? 'on' : '') +
              '">' +
              v +
              '</button>',
          )
          .join('') +
        '</div><canvas id="chart" width="880" height="480"></canvas><p>赤道面投影 · 半径 ' +
        dist(r) +
        '　<span style="color:#40e3ff">● 相机</span>　<span style="color:#ffba75">● 目标</span></p><button class="primary" id="overview">飞至此尺度</button><p id="near">正在读取区域…</p><div id="nearby"></div>',
      'map',
    )
    views.forEach((_, j) => action('view' + j, () => maps(j)))
    action('overview', () => {
      choose(center, true)
      space.go(center, false, r * 2.6)
    })
    if (i > 1)
      try {
        await space.loadCosmos()
      } catch {}
    if (pane !== 'map' || !$('view' + i).classList.contains('on')) return
    const cv = el<HTMLCanvasElement>('chart'),
      ctx = cv.getContext('2d')!,
      base = pos(center, space.ms)
    ctx.fillStyle = '#040a14'
    ctx.fillRect(0, 0, 880, 480)
    ctx.strokeStyle = '#193249'
    for (let j = 1; j <= 5; j++) {
      ctx.beginPath()
      ctx.arc(440, 240, 46 * j, 0, 2 * Math.PI)
      ctx.stroke()
    }
    ctx.fillRect(0, 0, 0, 0)
    ctx.beginPath()
    ctx.moveTo(0, 240)
    ctx.lineTo(880, 240)
    ctx.moveTo(440, 0)
    ctx.lineTo(440, 480)
    ctx.stroke()
    const pts: any[] = []
    function dot(
      v: ReturnType<typeof pos>,
      color: string,
      rr: number,
      o?: Obj,
    ) {
      if (!Number.isFinite(v.x) || v.distanceTo(base) > r * 1.02) return
      const x = 440 + ((v.x - base.x) / r) * 230,
        y = 240 + ((v.z - base.z) / r) * 230
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(x, y, rr, 0, 2 * Math.PI)
      ctx.fill()
      if (o) pts.push({ x, y, o, d: v.distanceTo(space.eye) })
    }
    const os =
      i === 0
        ? solar
        : i === 1
          ? [...space.batches.values()].flatMap((b) => b.rows)
          : [...space.cosmos, mw, solar[0]]
    for (const o of os)
      dot(pos(o, space.ms), '#98bce6', i === 0 ? 5 : i < 4 ? 3 : 1.6, o)
    dot(pos(active, space.ms), '#ffb269', 9)
    dot(space.eye, '#40e3ff', 5)
    cv.onclick = (e) => {
      let hit = pts.find(
        (p) =>
          Math.hypot(
            (e.offsetX * 880) / cv.clientWidth - p.x,
            (e.offsetY * 480) / cv.clientHeight - p.y,
          ) < 10,
      )
      if (hit) space.selected(hit.o, true)
    }
    $('near').textContent =
      pts.length +
      ' 条已载入记录 · ' +
      (i > 2
        ? '仅显示有距离或红移估算的样本，覆盖不均。'
        : '按距相机由近到远排列。')
    const closest = pts
      .sort((a, b) => a.d - b.d)
      .slice(0, 8)
      .map((x) => x.o)
    $('nearby').innerHTML = list(closest, true)
    bind($('nearby'), closest, (o) => space.selected(o, true))
  }
  action('maps', () => maps())
  let lastUpdate = 0
  space.tick = () => {
    const o = space.anchor || active,
      ms = space.ms
    $('utc').innerHTML =
      utc(ms).slice(0, 10) +
      '<span>' +
      utc(ms).slice(11) +
      ' <small>UTC</small></span>'
    const p = pos(o, ms),
      d = space.eye.distanceTo(p),
      [a, b] = angles(space.eye)
    $('speed').textContent = dist(space.velocity) + '/s'
    $('coords').textContent = 'RA ' + fmt(a, 3) + '°　DEC ' + fmt(b, 3) + '°'
    $('hud').firstElementChild!.textContent =
      o.r && d >= o.r ? '距表面 ' + dist(d - o.r) : '距中心 ' + dist(d)
    $('location').innerHTML =
      icon(MapPin, 16) +
      (space.flight
        ? '飞往'
        : !space.anchor
          ? '自由空间'
          : solar.includes(o)
            ? '太阳系'
            : o.t) +
      icon(ChevronRight, 13) +
      '<b>' +
      esc(o.n) +
      '</b>'
    $('hint').innerHTML = space.flight
      ? icon(Navigation) + ' 正在飞往 ' + esc(o.n)
      : space.mode === '地表'
        ? '地表示意 · 无高程'
        : active.src === 'SIM'
          ? '程序化模拟 · ' + active.id
          : !solar.includes(active)
            ? esc(model(active, ms)) + ' · 视觉示意'
            : ''
    if (performance.now() - lastUpdate > 550) {
      $('model').textContent =
        model(active, ms) +
        (solar.includes(active) && !active.map ? ' · 模拟外观' : '')
      if (infoTab === 1) $('params').innerHTML = info(space, active, 1)
      lastUpdate = performance.now()
    }
  }
  space.tick()
  if ('serviceWorker' in navigator && import.meta.env.PROD)
    navigator.serviceWorker
      .register(import.meta.env.BASE_URL + 'sw.js')
      .catch(() => {})
}
main().catch((e) => {
  console.error(e)
  if ($('loading'))
    $('loading').textContent =
      '加载失败，请使用本地 HTTP 服务与支持 WebGL2 的浏览器。' + e.message
})
