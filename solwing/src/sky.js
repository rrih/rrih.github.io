import * as T from 'three'

export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const vertexShader = `
varying vec3 ray;
void main() {
  ray = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`

const common = `
uniform float dusk, clock, travel, night;
varying vec3 ray;
uniform vec3 sun;
float hash(vec2 p){
  vec3 z=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  z+=dot(z,z.yzx+33.33);
  return fract((z.x+z.y)*z.z);
}
float noise(vec2 p) {
  vec2 f=fract(p);
  p=floor(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(p),hash(p+vec2(1,0)),f.x),
    mix(hash(p+vec2(0,1)),hash(p+1.),f.x),f.y);
}
vec3 horizon(){if(night>.5)return mix(vec3(.34,.32,.6),vec3(.67,.35,.63),dusk);return mix(vec3(.77,.948,.99),vec3(1.,.73,.66),dusk);}
`

const skyShader = `${common}
void main(){
  vec3 dir=normalize(ray);
  float h=max(dir.y,0.);
  float angle=length(dir-sun);
  vec3 high=mix(vec3(.035,.27,.68),vec3(.18,.095,.42),dusk);
  vec3 mid=mix(vec3(.06,.65,.925),vec3(.64,.37,.765),dusk);
  vec3 col=mix(horizon(),mid,smoothstep(-.045,.31,h));
  col=mix(col,high,smoothstep(.18,.73,h));
  vec2 p=dir.xy/max(abs(dir.z),.01);
  float w=p.y-p.x*.28-p.x*p.x*.062;
  float wind=noise(vec2(p.x*2.,w*46.));
  float bands=noise(vec2(p.x*4.-clock*.005,w*123.));
  col+=.17*smoothstep(.3,.72,h)*smoothstep(.4,.87,.45*bands+.55*wind);
  // High-altitude vapor trails.
  float trails = smoothstep(-.16,.5,p.x)*(1.-smoothstep(.8,1.4,p.x));
  float curve=w+p.x*p.x*.2;
  col+=trails*(.65*exp(-400.*abs(curve-.26))+.38*exp(-380.*abs(curve-.275)));
  if(night>.5){
    vec3 nebula=mix(vec3(.01,.054,.2),vec3(.17,.09,.34),dusk);
    col=mix(horizon(),nebula,smoothstep(0.,.36,h));
    col+=vec3(.03,.46,.48)*wind*exp(-7.*abs(w-.4+.24*p.x*p.x));
    vec2 grid=p*93.;
    float spark=hash(floor(grid));
    float power=1.-smoothstep(.01,.17,length(fract(grid)-.5));
    col+=smoothstep(.95,.99,spark)*power*smoothstep(.15,.34,h);
    col+=vec3(.14,.51,1.)*exp(-8.*angle);
    col+=vec3(.45,.91,1.)*exp(-99.*abs(angle-.084));
    col=mix(col,vec3(.075,.09,.293),1.-smoothstep(.077,.08,angle));
  }else{
  float glow=exp(-3.75*angle);
  col=mix(col,vec3(1.,.98,.805),glow*.88);
  col+=vec3(.84,.65,.3)*exp(-12.*angle);
  col=mix(col,vec3(1.,1.,.976),1.-smoothstep(.063,.065,angle));
  col+=.092*exp(-135.*abs(angle-.118));
  col+=.062*exp(-95.*abs(angle-.195));
  col+=.055*exp(-150.*abs(dir.y-sun.y))*exp(-1.7*angle);
  }
  col+=(hash(gl_FragCoord.xy)-.5)/256.;
  gl_FragColor=vec4(col,1.);
}`

const oceanShader = `${common}
void main(){
  vec3 v=normalize(ray);
  vec2 world=ray.xz+cameraPosition.xz-vec2(0.,travel);
  float t=clock*.54;
  float distanceZ=length(ray);
  vec2 p=world*vec2(.24,.86);
  float a=noise(p+vec2(.2,t*.43));
  float b=noise(p*1.75+vec2(a*.5,-t*.75));
  float m=a*.58+b*.42;
  float light=noise(world*.043+vec2(.2,t*.11));
  float depth=noise(world*.016+light*.28);
  vec3 shallow=vec3(.01,.90,.844);
  vec3 deep=vec3(.018,.29,.64);
  vec3 water=mix(deep,shallow,clamp(.12+depth*.72+light*.35-.28*m,0.,1.));
  water=mix(water,vec3(.157,.126,.44)+water*.39,dusk);
  float spark=smoothstep(.69,.88,m);
  float shine=pow(max(0.,dot(normalize(v.xz),normalize(sun.xz))),48.);
  water+=vec3(.27,.38,.46)*spark+.034*step(.57,b);
  water+=vec3(.07,.15,.14)*smoothstep(.46,.53,m);
  water+=vec3(.89,.68,.45)*shine*(.13+smoothstep(.48,.75,m));
  water+=vec3(1.,.96,.84)*smoothstep(.805-.17*shine,.851-.17*shine,m);
  if(night>.5){
    water=water*vec3(.2,.2,.48)+vec3(.017,.015,.09);
    water+=vec3(.11,.77,.87)*spark*shine;
  }
  water=mix(water,horizon(),smoothstep(6.,370.,distanceZ)*.98);
  gl_FragColor=vec4(water,1.);
}`

// Paint each cloud bank once. The overlapping lit crowns and cool undersides
// are kept on transparent planes, so islands can actually pass in front.
function cloudMap(seed) {
  const rand = random(seed)
  const cvs = document.createElement('canvas')
  cvs.width = 1024
  cvs.height = 512
  const ctx = cvs.getContext('2d')
  const puff = (x, y, r, h) => {
    const grad = ctx.createLinearGradient(x, y - h, x, y + h)
    grad.addColorStop(0, '#fffef3')
    grad.addColorStop(0.32, '#fff')
    grad.addColorStop(0.7, '#d2ecff')
    grad.addColorStop(1, '#a5d8ff')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.ellipse(x, y, r, h, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  const lobes = []
  for (let i = 0; i < 10; i++) {
    const x = 120 + i * 85
    const height = (1 - Math.abs(x - 512) / 512) ** 1.25 * (0.35 + rand() * 0.65)
    lobes.push([x, 405 - 205 * height, 65 + rand() * 53, 41 + 105 * height])
  }
  for (const [x, y, w, h] of lobes) {
    puff(x, y, w, h)
    for (let k = 0; k < 37; k++) {
      const a = rand() * Math.PI * 2
      const r = (rand() * 0.25 + 0.05) * h
      puff(x + Math.cos(a) * w * 0.84, y + Math.sin(a) * h * 0.85, r, r * (0.71 + rand() * 0.45))
    }
  }
  for (let i = 0; i < 65; i++) {
    const x = 90 + rand() * 844
    const r = Math.min(18 + rand() * 94, x, 1024 - x)
    puff(x, 440 - rand() * 55, r, r * (0.33 + rand() * 0.53))
  }
  ctx.globalCompositeOperation = 'destination-in'
  const fade = ctx.createLinearGradient(0, 0, 0, 512)
  fade.addColorStop(0, 'transparent')
  fade.addColorStop(0.16, 'white')
  fade.addColorStop(0.55, 'white')
  fade.addColorStop(0.96, 'transparent')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 1024, 512)
  const map = new T.CanvasTexture(cvs)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function createSky(scene) {
  const uniforms = {
    sun: { value: new T.Vector3() },
    night: { value: 0 },
    clock: { value: 0 },
    dusk: { value: 0 },
    travel: { value: 0 },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(620, 40, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader,
      fragmentShader: skyShader,
      uniforms,
      depthWrite: false,
    }),
  )
  sky.renderOrder = -10
  const sea = new T.Mesh(
    new T.PlaneGeometry(980, 680),
    new T.ShaderMaterial({ vertexShader, fragmentShader: oceanShader, uniforms }),
  )
  sea.rotation.x = -Math.PI / 2
  sea.position.set(0, -9, -260)
  scene.add(sky, sea)
  const geom = new T.PlaneGeometry(1, 1)
  const clouds = []
  const rand = random(482)
  for (let i = 0; i < 5; i++) {
    const mat = new T.MeshBasicMaterial({
      map: cloudMap(456 + i * 336),
      transparent: true,
      depthWrite: false,
      fog: false,
    })
    for (let j = 0; j < 4; j++) {
      const index = i * 4 + j
      const mesh = new T.Mesh(geom, mat)
      const size = 120 + rand() * 190
      mesh.scale.set(size, 0.51 * size, 1)
      const x = ((index % 10) - 4.5) * 102 + 40 * rand()
      mesh.position.set(x, 20 + rand() * 54 + (index < 10 ? 0 : 24), -395 + rand() * 90)
      mesh.userData.x = x
      mesh.renderOrder = -3
      scene.add(mesh)
      clouds.push(mesh)
    }
  }
  const cool = new T.Color(0xffffff),
    warm = new T.Color(0xffafac)
  const moon = new T.Color(0x6960bf),
    violet = new T.Color(0x93267f)
  return (clock, travel, dusk, camera, expert) => {
    uniforms.night.value = Number(expert)
    const narrow = Math.min(camera.aspect, 1)
    uniforms.sun.value.set(0.409 * narrow, 0.264, -1).normalize()
    sky.position.copy(camera.position)
    uniforms.clock.value = clock
    uniforms.travel.value = travel
    uniforms.dusk.value = dusk
    for (const c of clouds) {
      c.position.x = c.userData.x + Math.sin(clock * 0.023 + c.id) * 6
      c.material.color.lerpColors(expert ? moon : cool, expert ? violet : warm, dusk)
    }
  }
}
