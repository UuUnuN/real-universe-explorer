import * as T from 'three'
import { Body, RotationAxis } from 'astronomy-engine'
import {
  solar,
  earth,
  mw,
  pos,
  relative,
  dir,
  eq,
  angles,
  size,
  AU,
  LY,
  DAY,
  J2000,
  PC,
  DEG,
  dist,
  type Obj,
} from './astro'
import { texture, globe, cloud, spheres, points, rng } from './art'
import { get, tiles } from './cache'
const V = T.Vector3,
  Y = new V(0, 1, 0),
  Z = new V(0, 0, 1),
  X = new V(1, 0, 0)
const clamp = T.MathUtils.clamp
const aim = (v: T.Vector3) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(v, new V(), Y))
const isCloud = (o: Obj) => /星系|星团|星云|遗迹|类星体|黑洞/.test(o.t)
const seed = 73191,
  random = rng(seed)
export const sims: Obj[] = [
  {
    n: '模拟红矮星',
    id: 'SIM-73191-S',
    src: 'SIM',
    seed,
    t: '恒星',
    spec: 'M',
    r: 250000,
    mass: 0.35 * 1.988e30,
    xyz: dir(46, 21)
      .multiplyScalar(12 * LY)
      .toArray(),
  },
]
for (let i = 0; i < 4; i++) {
  const a = 0.08 * 2 ** i * (1 + random() * 0.22)
  sims.push({
    id: 'SIM-73191-P' + (i + 1),
    src: 'SIM',
    t: '行星',
    n: '模拟行星 ' + (i + 1),
    host: sims[0].id,
    xyz: sims[0].xyz,
    r: 3000 + random() * 8500,
    a,
    phase: random() * 6.28,
    period: 365.25 * Math.sqrt(a ** 3 / 0.35),
    seed,
  })
}
sims.push({
  n: '黑洞与吸积盘',
  id: 'SIM-73191-BH',
  src: 'SIM',
  seed,
  t: '黑洞',
  xyz: dir(90, -20)
    .multiplyScalar(1600 * LY)
    .toArray(),
})
export class Space {
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  main = new T.Scene()
  sky = new T.Scene()
  camera = new T.PerspectiveCamera(45, 1, 0.001, 1e7)
  eye = new V()
  q = new T.Quaternion()
  target = earth
  anchor: Obj | null = earth
  locked = true
  mode = '环绕'
  ms = Date.now()
  rate = 1
  speed = 1
  velocity = 0
  flight: any = null
  keys = new Set<string>()
  settings: Record<string, boolean> = {
    labels: true,
    lines: true,
    stars: true,
    air: true,
    clouds: true,
    back: true,
    art: true,
    sim: false,
    auto: true,
  }
  models = new Map<string, ReturnType<typeof globe>>()
  mist = new Map<string, ReturnType<typeof cloud>>()
  lines = new Map<string, { line: T.Line; ms: number }>()
  labels = new Map<string, HTMLButtonElement>()
  picks: { x: number; y: number; r: number; o: Obj }[] = []
  batches = new Map<string, { rows: Obj[]; mesh?: ReturnType<typeof points> }>()
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  year = 2000
  cosmos: Obj[] = []
  field?: ReturnType<typeof points>
  selected = (o: Obj, fly: boolean) => {}
  change = () => {}
  tick = () => {}
  marker = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial(), 80)
  backdrop = new T.Mesh(
    new T.SphereGeometry(1, 64, 32),
    new T.MeshBasicMaterial({
      map: texture('stars_milky_way'),
      side: T.BackSide,
      depthWrite: false,
      color: 0x30374a,
    }),
  )
  layer = document.createElement('div')
  ratio = Math.min(1.65, devicePixelRatio)
  last = 0
  lastUI = 0
  frames = 0
  fps = 0
  second = 0
  constructor(
    public known: Obj[],
    public manifest: any,
  ) {
    const canvas = this.renderer.domElement
    document.body.prepend(canvas)
    document.body.append(this.layer)
    this.layer.id = 'labels'
    this.renderer.autoClear = false
    this.renderer.setClearColor(0x03060f)
    this.marker.frustumCulled = false
    this.main.add(this.marker)
    this.sky.add(this.backdrop)
    this.backdrop.renderOrder = -5
    this.backdrop.scale.setScalar(1e6)
    this.backdrop.material.transparent = true
    this.backdrop.rotation.z = -0.47
    this.worker.onmessage = ({ data: { key, array } }) => {
      const batch = this.batches.get(key)
      if (!batch) return
      if (batch.mesh) {
        batch.mesh.geometry.setAttribute('position', new T.BufferAttribute(array, 3))
        batch.mesh.geometry.computeBoundingSphere()
        return
      }
      const c: number[] = [],
        s: number[] = []
      for (const o of batch.rows) {
        const red = /^[KM]/.test(o.spec) || o.temp < 4000
        c.push(...(red ? [1, 0.74, 0.56] : [0.72, 0.84, 1]))
        s.push(
          key === 'c0' ? clamp(5.2 - (o.mag ?? 8) * 0.55, 1.15, 6) : clamp(3.1 - (o.mag ?? 13) * 0.17, 1, 2),
        )
      }
      batch.mesh = points(array, c, s, key === 'c0' ? 0.96 : 0.55)
      this.sky.add(batch.mesh)
    }
    this.resize()
    addEventListener('resize', () => this.resize())
    this.controls(canvas)
    this.go(earth, true)
    this.add('c0')
    this.region()
    setInterval(() => this.region(), 3500)
    requestAnimationFrame(this.frame)
  }
  resize() {
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(innerWidth, innerHeight)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
  }
  async add(key: string) {
    if (this.batches.has(key)) return
    try {
      const rows = await get(key)
      this.batches.set(key, { rows })
      this.worker.postMessage({ rows, key, ms: this.ms })
    } catch {}
  }
  async region() {
    const center = this.eye.clone().divideScalar(PC)
    const near =
      center.length() < 6000
        ? await tiles(center.toArray(), clamp(center.length() * 0.25 + 25, 25, 600), this.manifest.chunks)
        : []
    for (const [key, b] of this.batches)
      if (key !== 'c0' && !near.includes(key)) {
        if (b.mesh) {
          this.sky.remove(b.mesh)
          b.mesh.geometry.dispose()
          b.mesh.material.dispose()
        }
        this.batches.delete(key)
      }
    for (const key of near.slice(0, 7)) await this.add(key)
    if (center.length() > 10000 && !this.field) await this.loadCosmos()
  }
  async loadCosmos() {
    if (this.field) return
    this.cosmos = await get('cosmos')
    if (this.field) return
    const c: number[] = [],
      p: number[] = [],
      s: number[] = []
    for (const o of this.cosmos) {
      p.push(
        ...dir(o.ra, o.dec)
          .multiplyScalar(o.pc / 1e6)
          .toArray(),
      )
      c.push(...(o.src === 'NGC' ? [1, 0.79, 0.56] : [0.48, 0.74, 1]))
      s.push(o.src === 'NGC' ? 3 : 2.3)
    }
    this.field = points(new Float32Array(p), c, s, 0.9)
    this.sky.add(this.field)
  }
  defaultDirection(o: Obj) {
    if (o.pc || o.src === 'SIM' || o.id === '10') return new V(0.17, 0.32, 1).normalize()
    const light = pos(o, this.ms).normalize().negate()
    const right = Y.clone().cross(light).normalize()
    const up = light.clone().cross(right)
    return light.multiplyScalar(0.53).addScaledVector(right, 0.78).addScaledVector(up, -0.16).normalize()
  }
  go(o: Obj, instant = false, range?: number) {
    if (o.src === 'SIM') this.settings.sim = true
    this.target = o
    this.anchor = o
    this.locked = true
    this.mode = '环绕'
    const u = pos(o, this.ms)
    if (!Number.isFinite(u.x)) {
      this.anchor = null
      this.locked = false
      this.mode = '自由'
      this.flight = null
      this.q.copy(aim(dir(o.ra, o.dec).negate()))
      this.change()
      return
    }
    const offset = this.eye.clone().sub(u),
      d = offset.length()
    const end = range ? new V(0.2, 1, 0.18).normalize() : this.defaultDirection(o)
    const r =
      range ??
      size(o) *
        Math.max(
          o.id === '699' ? 7.9 : 3.85,
          (innerHeight / Math.max(280, innerWidth - (innerWidth > 980 ? 590 : 30))) * 3.05,
        )
    if (instant) {
      this.eye.copy(u).addScaledVector(end, r)
      this.q.copy(aim(end))
      this.flight = null
    } else
      this.flight = {
        start: performance.now(),
        d: Math.max(d, 1e-7),
        q: this.q.clone(),
        from: d ? aim(offset) : aim(end),
        to: aim(end),
        r,
      }
    this.change()
  }
  free() {
    this.flight = null
    this.anchor = null
    this.locked = false
    this.mode = '自由'
    this.change()
  }
  setMode(m: string) {
    const o = this.target,
      p = pos(o, this.ms)
    if (m === '自由' || !isFinite(p.x)) {
      this.free()
      return
    }
    this.flight = null
    this.mode = m
    this.anchor = o
    this.locked = m === '环绕'
    const v = this.eye.clone().sub(p).normalize()
    if (!v.length()) v.copy(Z)
    if (m === '环绕') this.q.copy(aim(v))
    if (m === '地表') {
      if (!o.r) {
        this.go(o)
        return
      }
      this.eye.copy(p).addScaledVector(v, o.r * 1.00015)
      const tangent = Y.clone().cross(v).normalize()
      this.q.setFromRotationMatrix(new T.Matrix4().lookAt(new V(), tangent.addScaledVector(v, 0.09), v))
    }
    if (m === '第一人称') this.q.copy(aim(v.clone().negate()))
    this.change()
  }
  controls(c: HTMLCanvasElement) {
    let startX = 0,
      startY = 0,
      drag = false,
      lx = 0,
      ly = 0
    const touches = new Map<number, T.Vector2>()
    c.onpointerdown = (e) => {
      touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
      begin(e)
    }
    const begin = (e: PointerEvent) => {
      startX = lx = e.clientX
      startY = ly = e.clientY
      drag = true
      c.setPointerCapture(e.pointerId)
    }
    c.onpointermove = (e) => {
      if (!drag) return
      if (touches.size === 2 && touches.has(e.pointerId)) {
        const [a, b] = [...touches.values()],
          old = a.distanceTo(b)
        touches.get(e.pointerId)!.set(e.clientX, e.clientY)
        const now = a.distanceTo(b)
        if (old && now) c.dispatchEvent(new WheelEvent('wheel', { deltaY: Math.log(old / now) * 500 }))
        return
      }
      const dx = (e.clientX - lx) * 0.005,
        dy = (e.clientY - ly) * 0.005
      lx = e.clientX
      ly = e.clientY
      this.flight = null
      const s = this.locked ? -1 : 1
      this.q
        .multiply(new T.Quaternion().setFromAxisAngle(Y, -dx * s))
        .multiply(new T.Quaternion().setFromAxisAngle(X, -dy * s))
        .normalize()
      if (this.locked && this.anchor) {
        const p = pos(this.anchor, this.ms)
        this.eye.copy(Z.clone().applyQuaternion(this.q).multiplyScalar(this.eye.distanceTo(p)).add(p))
      }
    }
    c.onpointercancel = () => {
      drag = false
      touches.clear()
    }
    c.onpointerup = (e) => {
      touches.delete(e.pointerId)
      if (!drag) return
      drag = false
      if (touches.size) return
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 5) return
      const o = this.pick(e.clientX, e.clientY)
      if (o) this.selected(o, false)
    }
    c.ondblclick = (e) => {
      const o = this.pick(e.clientX, e.clientY)
      if (o) this.selected(o, true)
    }
    c.onwheel = (e) => {
      e.preventDefault()
      this.flight = null
      const p = pos(this.anchor || this.target, this.ms)
      const r = size(this.anchor || this.target)
      if (this.locked && isFinite(p.x)) {
        const v = this.eye.clone().sub(p),
          h = Math.max(0.0001, v.length() - r)
        this.eye
          .copy(p)
          .addScaledVector(
            v.normalize(),
            r + clamp(h * Math.exp(clamp(e.deltaY * 0.002, -1.8, 1.8)), r * 0.00005, 6e10 * LY),
          )
      } else
        this.eye.addScaledVector(
          Z.clone().applyQuaternion(this.q),
          Math.sign(e.deltaY) * this.velocity * 0.42,
        )
    }
    addEventListener('keydown', (e) => {
      if (!(e.target as HTMLElement).matches('input,select,textarea')) this.keys.add(e.code)
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => this.keys.clear())
  }
  pick(x: number, y: number) {
    const hit = this.picks
      .filter((p) => Math.hypot(x - p.x, y - p.y) < Math.max(p.r, 9))
      .sort((a, b) => a.r - b.r)[0]
    if (hit) return hit.o
    const v = new V((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5)
      .unproject(this.camera)
      .normalize()
    let best = Math.cos(6 / innerHeight),
      o: Obj | undefined
    const calc = (row: Obj) => {
      const n = pos(row, this.ms).sub(this.eye).normalize().dot(v)
      if (n > best) {
        best = n
        o = row
      }
    }
    if (this.field?.visible) this.cosmos.forEach(calc)
    if (this.settings.stars) for (const b of this.batches.values()) if (b.mesh?.visible) b.rows.forEach(calc)
    return o
  }
  move(dt: number, time: number) {
    const a = this.anchor,
      old = a ? pos(a, this.ms) : null
    this.ms = clamp(
      this.ms + this.rate * 1000 * (this.clockElapsed || dt),
      Date.UTC(1600, 0),
      Date.UTC(2600, 0),
    )
    const p = a ? pos(a, this.ms) : null
    if (p && old) this.eye.add(p.clone().sub(old))
    const f = this.flight
    if (f && p) {
      const t = clamp((time - f.start) / 1900, 0, 1),
        u = t * t * (3 - 2 * t)
      const v = f.from.clone().slerp(f.to, u),
        r = Math.exp(Math.log(f.d) * (1 - u) + Math.log(f.r) * u)
      this.eye.copy(p).addScaledVector(Z.clone().applyQuaternion(v), r)
      this.q.copy(f.q).slerp(v, Math.min(1, t * 4))
      if (t === 1) {
        this.flight = null
        this.region()
        this.change()
      }
    }
    const focus = a || this.target,
      ref = pos(focus, this.ms)
    let h = this.eye.distanceTo(ref) - size(focus)
    if (!isFinite(h)) h = Math.min(this.eye.length(), LY)
    if (!a) for (const o of solar) h = Math.min(h, this.eye.distanceTo(pos(o, this.ms)) - size(o))
    this.velocity = this.speed * (this.settings.auto ? Math.max(0.001, h * 0.62) : 10)
    const k = (s: string) => +this.keys.has('Key' + s)
    const m = new V(k('D') - k('A'), k('E') - k('Q'), k('S') - k('W'))
    if (m.length()) {
      if (this.mode === '环绕') this.free()
      this.eye.addScaledVector(
        m.normalize().applyQuaternion(this.q),
        dt * this.velocity * (this.keys.has('ShiftLeft') ? 6 : 1),
      )
      if (focus.r && isFinite(ref.x) && this.eye.distanceTo(ref) < focus.r * 1.00002)
        this.eye
          .sub(ref)
          .setLength(focus.r * 1.00002)
          .add(ref)
    }
    const yr = Math.floor((this.ms - J2000) / DAY / 365.25)
    if (yr !== this.year && time - this.lastUI > 100) {
      this.year = yr
      for (const [key, { rows }] of this.batches) this.worker.postMessage({ key, rows, ms: this.ms })
    }
  }
  orbit(o: Obj, unit: number) {
    if (!o.period || !this.settings.lines || o.src === 'SIM') return
    const parent = o.parent ? solar.find((x) => x.id === o.parent)! : solar[0],
      base = pos(parent, this.ms)
    const d = this.eye.distanceTo(base),
      r = relative(o, this.ms).length()
    if (d / r > 170 || Math.abs(d - r) > unit * 200 || unit < r / 400) return
    let cur = this.lines.get(o.id)
    if (!cur || Math.abs(cur.ms - this.ms) > DAY * o.period * 0.07) {
      if (cur) {
        this.main.remove(cur.line)
        cur.line.geometry.dispose()
        ;(cur.line.material as T.Material).dispose()
      }
      const pts = Array.from({ length: 241 }, (_, i) =>
        relative(o, this.ms + (i / 240 - 0.5) * o.period * DAY).divideScalar(r),
      )
      const line = new T.Line(
        new T.BufferGeometry().setFromPoints(pts),
        new T.LineBasicMaterial({
          transparent: true,
          color: o.id === this.target.id ? 0x67dfff : 0x7595c9,
          opacity: o.el ? 0.23 : 0.51,
        }),
      )
      line.userData.r = r
      this.main.add(line)
      cur = { line, ms: this.ms }
      this.lines.set(o.id, cur)
    }
    cur.line.visible = true
    cur.line.position.copy(base).sub(this.eye).divideScalar(unit)
    cur.line.scale.setScalar(cur.line.userData.r / unit)
  }
  clockElapsed = 0
  frame = (time: number) => {
    requestAnimationFrame(this.frame)
    this.clockElapsed = this.last ? (time - this.last) / 1000 : 0.016
    const dt = Math.min(0.18, this.clockElapsed)
    this.last = time
    this.frames++
    if (time - this.second > 1600) {
      this.fps = Math.round((1000 * this.frames) / (time - this.second))
      this.frames = 0
      this.second = time
      const ratio = clamp(
        this.ratio + (this.fps < 24 ? -0.15 : this.fps > 52 ? 0.1 : 0),
        0.8,
        Math.min(1.65, devicePixelRatio),
      )
      if (ratio !== this.ratio) {
        this.ratio = ratio
        this.resize()
      }
    }
    this.move(dt, time)
    const cam = this.camera
    cam.quaternion.copy(this.q)
    cam.updateMatrixWorld()
    const pc = this.eye.clone().divideScalar(PC),
      range = pc.length()
    this.backdrop.visible = this.settings.back && range < 3000
    this.backdrop.material.opacity = clamp(1 - range / 3000, 0, 1)
    for (const { mesh } of this.batches.values())
      if (mesh) {
        mesh.position.copy(pc).negate()
        mesh.visible = this.settings.stars && range < 16000
        mesh.material.uniforms.dpi.value = this.ratio * 1.18
      }
    if (this.field) {
      this.field.position.copy(pc).multiplyScalar(-1e-6)
      this.field.visible = range > 200000
      this.field.material.uniforms.dpi.value = this.ratio
    }
    this.renderer.clear()
    this.renderer.render(this.sky, cam)
    this.renderer.clearDepth()
    for (const { g } of this.models.values()) g.visible = false
    for (const g of this.mist.values()) g.visible = false
    for (const { line } of this.lines.values()) line.visible = false
    for (const b of this.labels.values()) b.hidden = true
    const focus = this.anchor || this.target
    const scale = this.eye.distanceTo(pos(focus, this.ms))
    const unit = Math.max(0.00001, (isFinite(scale) ? scale : this.eye.length()) / 35)
    const list = [...solar, ...this.known.filter((o) => !o.host), mw, ...(this.settings.sim ? sims : [])]
    if (!list.some((o) => o.id === this.target.id)) list.push(this.target)
    this.picks = []
    let count = 0
    const labels: { x: number; y: number; o: Obj; r: number }[] = []
    for (const o of list) {
      const w = pos(o, this.ms),
        p = w.clone().sub(this.eye),
        d = p.length(),
        r = size(o)
      if (!isFinite(d) || !d) continue
      if (o.src === 'POS') continue
      const ratio = r / d,
        selected = o.id === this.target.id
      const k = Math.min(1 / unit, 2e5 / d),
        loc = p.clone().multiplyScalar(k)
      const rad = ratio * innerHeight * 1.207
      if (solar.includes(o)) this.orbit(o, unit)
      const uv = loc.clone().project(cam),
        x = ((uv.x + 1) * innerWidth) / 2,
        y = ((1 - uv.y) * innerHeight) / 2
      const inView =
        uv.z < 1 && uv.z > 0 && x >= -rad && x <= innerWidth + rad && y >= -rad && y <= innerHeight + rad
      if (isCloud(o)) {
        if (!this.settings.art || rad < 8 || (o.src === 'MW' && range < 800)) continue
        let g = this.mist.get(o.id)
        if (!g) {
          g = cloud(o)
          this.mist.set(o.id, g)
          this.main.add(g)
        }
        g.visible = true
        g.scale.setScalar(r * k)
        g.position.copy(loc)
        g.material.uniforms.dpi.value = this.ratio * clamp(rad / 170, 0.3, 2)
        g.material.uniforms.alpha.value =
          (/星云|遗迹/.test(o.t)
            ? 0.045
            : o.t.includes('星系')
              ? 0.17
              : ['黑洞', '类星体'].includes(o.t)
                ? 0.26
                : 0.51) *
          clamp(rad / 90, 0.16, 1) *
          (o.src === 'MW' ? clamp(range / 5000, 0, 1) : 1)
        if (o.t === '黑洞' || o.t === '类星体') g.rotateY(dt * 0.14)
      } else if (inView && rad > 0.65) {
        let model = this.models.get(o.id)
        if (!model) {
          model = globe(o)
          this.models.set(o.id, model)
          this.main.add(model.g)
        }
        const { g, surface, uniforms: u } = model
        g.visible = true
        g.position.copy(loc)
        g.scale.setScalar(r * k)
        surface.geometry = spheres[rad > 100 ? 2 : rad > 24 ? 1 : 0]
        u.sun.value.copy(
          o.host || o.src === 'SIM' ? new V(-0.8, 0.4, 0.5).normalize() : w.clone().normalize().negate(),
        )
        u.clouds.value = this.settings.clouds
        u.air.value = this.settings.air
        u.phase.value = (((this.ms - J2000) / DAY) * 0.022) % 1
        if (o.map || o.en === 'Pluto') {
          const axis = RotationAxis(o.en as Body, new Date(this.ms))
          const north = eq(axis.north).normalize()
          const node = dir(axis.ra * 15 + 90, 0)
          if (o.id === earth.id) node.set(0, 0, -1).projectOnPlane(north).normalize()
          g.quaternion.setFromRotationMatrix(
            new T.Matrix4().makeBasis(node, north, node.clone().cross(north).normalize()),
          )
          g.rotateY(axis.spin * DEG)
        }
      }
      if (!inView) continue
      const visible =
        selected ||
        (solar.includes(o) && d < AU * 500) ||
        (o.src === 'SIM' && d < LY * 0.1) ||
        (o.pc && range > 1 && d < Math.max(30, range * 2) * PC)
      if (!visible) continue
      if (rad < 2.1) {
        this.marker.setMatrixAt(
          count,
          new T.Matrix4().scale(new V().setScalar((loc.length() * 1.8) / innerHeight)).setPosition(loc),
        )
        this.marker.setColorAt(
          count++,
          new T.Color(o.id === '10' ? 0xffd29c : selected ? 0x66eeff : 0xa7c7eb),
        )
      }
      if (rad < innerHeight * 0.9) this.picks.push({ x, y, r: rad, o })
      if (
        this.settings.labels &&
        (selected ||
          (rad < 32 && rad > 0.1) ||
          (!o.el && rad < 0.1 && d > AU * 0.1 && !o.parent) ||
          (o.parent && d < AU * 0.05))
      )
        labels.push({ x, y, o, r: rad })
    }
    this.marker.count = count
    this.marker.instanceMatrix.needsUpdate = true
    if (this.marker.instanceColor) this.marker.instanceColor.needsUpdate = true
    const used: number[][] = []
    for (const { x, y, o, r } of labels.sort(
      (a, b) => +(b.o.id === this.target.id) - +(a.o.id === this.target.id),
    )) {
      const active = o.id === this.target.id,
        call = active && r > 60 && r < innerHeight * 0.43 && this.locked
      if (!active && Math.abs(x - innerWidth / 2) < 130 && y > innerHeight - 150) continue
      const left = call ? x + r * (isCloud(o) ? 0.43 : 0.73) : x + 7,
        top = call ? y - r * (isCloud(o) ? 0.24 : 0.68) : y - 10
      if (
        (active && r > 60 && !call) ||
        (!active && this.picks.some((p) => p.r > 35 && Math.hypot(p.x - x, p.y - y) < p.r + 24)) ||
        used.some(([a, b]) => Math.abs(a - left) < 100 && Math.abs(b - top) < 27)
      )
        continue
      used.push([left, top])
      let b = this.labels.get(o.id)
      if (!b) {
        b = document.createElement('button')
        this.layer.append(b)
        this.labels.set(o.id, b)
        b.onclick = () => this.selected(o, true)
      }
      b.hidden = false
      b.className = call ? 'callout' : active ? 'bright' : ''
      b.textContent = o.n
      b.style.transform = 'translate(' + left + 'px,' + top + 'px)'
    }
    this.renderer.render(this.main, cam)
    // Release geometry of objects no longer visited. Sphere meshes share LOD buffers.
    for (const [id, g] of this.mist)
      if (this.mist.size > 15 && !g.visible) {
        this.main.remove(g)
        g.geometry.dispose()
        g.material.dispose()
        g.children.forEach((m) => {
          if (m instanceof T.Mesh) {
            if (m.geometry instanceof T.TorusGeometry) m.geometry.dispose()
            m.material.dispose()
          }
        })
        this.mist.delete(id)
      }
    for (const [id, m] of this.models)
      if (this.models.size > 40 && !m.g.visible && id !== '699') {
        this.main.remove(m.g)
        m.g.traverse((v) => {
          if (v instanceof T.Mesh) v.material.dispose()
        })
        this.models.delete(id)
      }
    for (const [id, b] of this.labels)
      if (this.labels.size > 100 && b.hidden) {
        b.remove()
        this.labels.delete(id)
      }
    if (time - this.lastUI > 120) {
      this.tick()
      this.lastUI = time
    }
  }
}
