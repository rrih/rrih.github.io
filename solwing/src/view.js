import * as T from 'three'
import { createFighter } from './fighter.js'
import { createIsles } from './isles.js'
import { createSky } from './sky.js'

const mix = T.MathUtils.lerp
function streaks(scene) {
  const geometry = new T.BufferGeometry()
  const verts = new Float32Array(4 * 2 * 3)
  geometry.setAttribute('position', new T.BufferAttribute(verts, 3))
  geometry.setAttribute('alpha', new T.Float32BufferAttribute([0.78, 0.78, 0, 0, 0.78, 0.78, 0, 0], 1))
  geometry.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7])
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `attribute float alpha; varying float a;
    void main() {a=alpha;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float a; void main(){gl_FragColor=vec4(.83,.99,1.,a);}`,
    }),
  )
  mesh.frustumCulled = false
  scene.add(mesh)
  const p = new T.Vector3()
  return (jet, menu) => {
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1,
        end = i % 4 > 1
      p.set((2.57 + (i % 2 ? 1 : -1) * (end ? 0.091 : 0.022)) * side, 0.19, 1.22)
      jet.localToWorld(p)
      if (end) {
        p.z += 7
        p.x += menu * 4.3
        p.y -= menu * 2.1
      }
      p.toArray(verts, i * 3)
    }
    geometry.attributes.position.needsUpdate = true
  }
}

export function createView(canvas, reduced) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(58, 1, 0.16, 800)
  const ambient = new T.HemisphereLight(0xfffaff, 0xa0c0ff, 2.0)
  const sun = new T.DirectionalLight(0xfff5de, 2)
  sun.position.set(-4, 8, -3)
  const blue = new T.Color(0xabe6fb),
    rose = new T.Color(0xf8b2b1)
  scene.fog = new T.FogExp2(0xabe6fb, 0.0079)
  scene.add(ambient, sun)
  const sky = createSky(scene),
    isles = createIsles(scene)
  const jet = createFighter()
  scene.add(jet.group)
  const trails = streaks(scene)
  let aspect,
    quality = 1
  const resize = () => {
    aspect = canvas.clientWidth / canvas.clientHeight
    renderer.setPixelRatio(
      quality *
        Math.min(devicePixelRatio, 2, Math.sqrt(2450000 / (canvas.clientWidth * canvas.clientHeight))),
    )
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
  }
  resize()
  const spot = new T.Vector3()
  function adapt(fps) {
    const next = T.MathUtils.clamp(quality + (fps < 36 ? -0.13 : fps > 55 ? 0.05 : 0), 0.62, 1)
    if (next !== quality) {
      quality = next
      resize()
    }
  }
  const night = new T.Color(0x545198)
  const evening = new T.Color(0xaa529b)
  const purple = new T.Color()
  function draw(t, game, menu = 1, expert = false) {
    const portrait = aspect <= 1
    const motion = reduced ? 0 : 1
    const dusk = game?.dusk || 0
    const boost = game?.burst > 0 ? 1 : 0
    const p = game?.player || { x: 0, y: 0, roll: 0, bank: 0, pitch: 0 }
    const bank = p.bank
    const z = Math.max(10.7, 8.45 / aspect)
    const shake = (game?.shake || 0) * motion
    const tremor = () => shake * (Math.random() - 0.5)
    const camZ = mix(z, 8.8, menu)
    camera.position.set(
      p.x * mix(0.68, 0.96, portrait ? 1 : 0) * (1 - menu) + tremor(),
      mix(p.y * 0.65 + 3.05, 5, menu) + tremor(),
      camZ,
    )
    camera.fov = mix(57 + 7 * boost * motion, 58, menu)
    camera.rotation.set(mix(-0.086, portrait ? 0.036 : -0.048, menu), 0, bank * 0.065 * motion, 'YXZ')
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const f = camZ * Math.tan((camera.fov * Math.PI) / 360)
    spot.set(
      (portrait ? 0.065 : 0.395) * aspect * f,
      ((portrait ? -0.105 : -0.069) + Math.sin(t * 1.1) * 0.019 * motion) * f,
      -camZ,
    )
    camera.localToWorld(spot)
    const craft = jet.group
    craft.position.set(p.x, p.y, 0).lerp(spot, menu)
    craft.rotation.set(
      mix(p.pitch, 0.215, menu),
      mix(bank * 0.16, 0.66 + motion * Math.sin(t * 0.26) * 0.042, menu),
      mix(p.roll + bank, 0.36 + motion * Math.cos(t * 0.72) * 0.062, menu),
      'YXZ',
    )
    craft.scale.setScalar(mix(1, Math.min(f * 0.333, f * aspect * (portrait ? 0.3 : 0.174)), menu))
    jet.update(t, mix(boost, 0.57, menu), bank)
    craft.visible = !(motion && p.hurt > 0.2 && Math.floor(t * 11) % 3 === 0)
    trails(craft, menu)
    scene.fog.color.lerpColors(blue, rose, dusk)
    if (expert) scene.fog.color.copy(purple.lerpColors(night, evening, dusk))
    sky(t, game?.travel || 0, dusk, camera, expert)
    isles(t, game?.travel || 0, expert)
    renderer.render(scene, camera)
  }
  return { draw, resize, scene, camera, adapt }
}
