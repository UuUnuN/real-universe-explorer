import * as T from 'three'
import type { Obj } from './astro'
const loader = new T.TextureLoader(),
  maps = new Map<string, T.Texture>()
export function texture(name: string) {
  if (!maps.has(name)) {
    const t = loader.load(import.meta.env.BASE_URL + 'maps/' + name + (name === 'ring' ? '.png' : '.jpg'))
    t.wrapS = T.RepeatWrapping
    t.anisotropy = 4
    maps.set(name, t)
  }
  return maps.get(name)!
}
const vertexShader = `
varying vec3 N,V;varying vec2 U;
void main(){
 U=uv;N=normalize(mat3(modelMatrix)*normal);
 vec4 p=modelMatrix*vec4(position,1.);V=cameraPosition-p.xyz;
 gl_Position=projectionMatrix*viewMatrix*p;
}`
const fragmentShader = `
varying vec3 N,V;varying vec2 U;
uniform vec3 sun,tint;uniform sampler2D day,night,cloud;
uniform bool earth,star,hasMap,air,clouds,cool;
uniform float phase,seed;
float noise2(vec2 uv){
 vec2 i=floor(uv),f=fract(uv);f=f*f*(3.-2.*f);
 vec4 r=fract(sin(dot(i,vec2(127.1,311.7))+seed+vec4(0.,127.1,311.7,438.8))*43758.54);
 return mix(mix(r.x,r.y,f.x),mix(r.z,r.w,f.x),f.y);
}
void main(){
 vec3 n=normalize(N),v=normalize(V);
 float l=dot(n,sun),mu=clamp(dot(n,v),0.,1.),rim=1.-mu;
 vec3 base=texture2D(day,U).rgb;
 if(!hasMap){
 float h=0.,s=1.;
 for(int i=0;i<7;i++){h+=s*noise2(U*vec2(20.,10.)/s);s*=.5;}
 base=tint*(.38+.6*h);
 }
 if(star){if(cool)base=vec3(dot(base,vec3(.35,.52,.13))*.81+.28);gl_FragColor=vec4((base*1.12+vec3(.14,.098,.05))*(1.-.35*rim*rim)*tint,1.);return;}
 float light=pow(max(0.,l),.45);
 vec3 col=base*(.052+1.12*light);
 if(earth){
 vec2 q=U+vec2(phase,0.);
 float c=clouds?texture2D(cloud,q).r:0.;
 float sea=smoothstep(.04,.25,base.b-base.r);
 base=mix(base*vec3(1.06,1.04,1.01),base*vec3(.41,.72,1.01),sea);
 float shadow=clouds?texture2D(cloud,q+.0015).r:0.;
 col=base*(.055+1.12*light)*(1.-.27*shadow);
 col+=vec3(1.,.96,.88)*pow(max(0.,dot(reflect(-sun,n),v)),36.)*sea*.37;
 col=mix(col,vec3(.93,.96,1.)*(.05+1.19*light),min(c*1.42,1.));
 vec3 cities=texture2D(night,U).rgb;
 col+=max(vec3(0.),cities-vec3(.018,.026,.046))*vec3(1.65,1.32,.93)*(1.-smoothstep(-.25,.12,l))*(1.-.55*c);
 col+=vec3(.005,.012,.034);
 if(air){
 col+=vec3(.04,.31,.79)*pow(rim,2.8)*(.23+1.24*smoothstep(-.3,.6,l));
 col+=vec3(.48,.84,1.)*pow(rim,11.)*smoothstep(-.32,.42,l);
 }
 }
 gl_FragColor=vec4(col,1.);
}`
const empty = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
empty.needsUpdate = true
export const spheres = [16, 48, 160].map((n) => new T.SphereGeometry(1, n, n / 2))
export function globe(o: Obj) {
  const earth = o.id === '399',
    star = o.t === '恒星'
  const uniforms = {
    cool: { value: /^[OBA]/.test(o.spec) },
    day: { value: o.map ? texture(o.map) : star ? texture('sun') : empty },
    night: { value: earth ? texture('earth_nightmap') : empty },
    cloud: { value: earth ? texture('earth_clouds') : empty },
    phase: { value: 0 },
    sun: { value: new T.Vector3() },
    tint: {
      value: new T.Vector3(
        ...(star
          ? /^[OBA]/.test(o.spec)
            ? [0.67, 0.93, 1.44]
            : o.spec?.startsWith('M')
              ? [1.2, 0.62, 0.46]
              : [1, 1, 1]
          : o.host
            ? [0.42, 0.54, 0.61]
            : [0.62, 0.56, 0.52]),
      ),
    },
    earth: { value: earth },
    hasMap: { value: !!o.map || star },
    star: { value: star },
    air: { value: true },
    clouds: { value: true },
    seed: { value: hash(o.id) % 100 },
  }
  const g = new T.Group()
  const surface = new T.Mesh(spheres[2], new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader }))
  g.add(surface)
  if (earth || star) {
    const halo = new T.Mesh(
      spheres[2],
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        transparent: true,
        side: T.BackSide,
        depthWrite: false,
        blending: T.AdditiveBlending,
        fragmentShader: `
 varying vec3 V,N;uniform vec3 sun;uniform bool star,air,cool;
 void main(){
 vec3 n=normalize(N),v=normalize(V);
 float h=max(0.,length(cross(n,v))*(star?2.8:1.15)-1.);
 float l=smoothstep(-.4,.4,dot(normalize(n-v*dot(n,v)),sun));
 vec3 c=(vec3(.17,.52,1.)*exp(-h*77.)+vec3(.04,.19,.5)*exp(-h*23.))*(.14+.86*l);
 if(star)c=(cool?vec3(.25,.58,1.):vec3(1.,.58,.24))*(.72*exp(-h*5.)+.25*exp(-h*2.));
 gl_FragColor=vec4(c,(star||air)?1.:0.);
 }`,
      }),
    )
    halo.scale.setScalar(earth ? 1.15 : 2.8)
    g.add(halo)
  }
  if (o.id === '699') {
    const geo = new T.RingGeometry(1.12, 2.34, 192),
      p = geo.attributes.position
    for (let i = 0; i < p.count; i++)
      geo.attributes.uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 1.12) / 1.22, 0.5)
    const ring = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        map: texture('ring'),
        transparent: true,
        side: T.DoubleSide,
        color: 0xb6997a,
      }),
    )
    ring.rotation.x = -Math.PI / 2
    g.add(ring)
  }
  return { surface, g, uniforms }
}
export function hash(s: string) {
  let h = 2176136261
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}
export function rng(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function cloud(o: Obj) {
  const random = rng(hash(o.id)),
    gauss = () => random() + random() + random() - 1.5
  const galaxy = o.t.includes('星系'),
    neb = o.t.includes('星云') || o.t.includes('遗迹'),
    bh = o.t === '类星体' || o.t === '黑洞'
  const spheroid = o.m === 87 || o.morph?.startsWith('E') || (!galaxy && !neb && !bh)
  const count = galaxy ? 64000 : bh ? 40000 : 18000
  const p = [],
    c = [],
    b = []
  for (let i = 0; i < count; i++) {
    let r = random() ** 0.8,
      a = random() * Math.PI * 2,
      y = gauss() * 0.09,
      color = new T.Color()
    if (spheroid) {
      r = random() ** 1.9
      y = gauss() * r
      r *= 0.8
      color.setRGB(1, 0.82, 0.62)
    } else if (galaxy) {
      const core = random() < 0.21
      if (core) {
        r *= 0.19
        y = gauss() * 0.16
      } else {
        a =
          (i % (o.src === 'MW' ? 4 : 2)) * (o.src === 'MW' ? Math.PI / 2 : Math.PI) +
          3.35 * Math.log(0.12 + r) +
          gauss() * (random() < 0.23 ? 2 : 0.32 + 0.26 * r)
        y *= 0.56
      }
      color.setRGB(
        ...((r < 0.24 ? [1, 0.76, 0.48] : random() < 0.1 ? [1, 0.33, 0.52] : [0.41, 0.64, 1]) as [
          number,
          number,
          number,
        ]),
      )
    } else if (bh) {
      r = 0.28 + r * r * 0.75
      y *= 0.17
      color.setRGB(1, 0.32 + 0.48 * (1 - r), 0.08 + 0.36 * (1 - r))
    } else {
      y = gauss() * 0.6
      r = 0.63 + 0.32 * gauss() + 0.16 * Math.sin(a * 4 + y * 7)
      if (o.m === 57) y *= 0.28
      color.setRGB(...((r > 0.62 ? [1, 0.16, 0.22] : [0.17, 0.57, 1]) as [number, number, number]))
    }
    p.push(r * Math.cos(a), y, r * Math.sin(a))
    c.push(color.r, color.g, color.b)
    b.push(
      bh
        ? 3 + random() ** 3 * 7
        : neb
          ? 14 + random() * 26
          : galaxy && random() < 0.08
            ? 5 + random() * 5
            : 1 + random() ** 5 * 3,
    )
  }
  const obj = points(new Float32Array(p), c, b, neb ? 0.045 : 0.44)
  if (bh) {
    const core = new T.Mesh(spheres[1], new T.MeshBasicMaterial({ color: 0x000000 }))
    core.scale.setScalar(0.26)
    obj.add(core)
    const ring = new T.Mesh(
      new T.TorusGeometry(0.266, 0.006, 10, 128),
      new T.MeshBasicMaterial({ color: 0xffcd87 }),
    )
    obj.add(ring)
    ring.onBeforeRender = (_, __, camera) => {
      ring.quaternion.copy(obj.quaternion).invert().multiply(camera.quaternion)
    }
  }
  obj.rotation.set(bh ? 0.08 : o.m === 31 ? 0.15 : 0.52, 0.31, o.m === 31 ? -0.38 : 0.12)
  if (o.src === 'MW')
    obj.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      new T.Vector3(-0.86767, 0.45598, 0.19808).normalize(),
    )
  return obj
}
export function points(p: Float32Array, c: number[], b: number[], alpha: number) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(p, 3))
  geo.setAttribute('tint', new T.Float32BufferAttribute(c, 3))
  geo.setAttribute('sz', new T.Float32BufferAttribute(b, 1))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { alpha: { value: alpha }, dpi: { value: 1 } },
    vertexShader: `attribute vec3 tint;attribute float sz;varying vec3 v;uniform float dpi;
 void main(){v=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=sz*dpi;}`,
    fragmentShader: `varying vec3 v;uniform float alpha;
 void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(v,alpha*(exp(-4.*r*r)-.018));}`,
  })
  return new T.Points(geo, mat)
}
