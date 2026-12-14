import * as T from 'three'
import { createFoe } from './foes.js'
import { random } from './sky.js'

function hoop() {
  const group = new T.Group()
  const inner = new T.MeshBasicMaterial({ color: 0xfffdba })
  const trim = new T.MeshBasicMaterial({ color: 0xff8216 })
  const border = new T.MeshBasicMaterial({ color: 0xffc117 })
  const ring = (radius, width, material) => {
    const mesh = new T.Mesh(new T.TorusGeometry(radius, width, 7, 64), material)
    group.add(mesh)
    return mesh
  }
  ring(3.35, 0.23, trim)
  ring(3.35, 0.118, inner).position.z = 0.175
  ring(3.76, 0.042, border)
  const motes = new T.InstancedMesh(new T.OctahedronGeometry(1), border, 16)
  const tick = new T.Object3D()
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8
    tick.position.set(Math.cos(a) * 3.72, Math.sin(a) * 3.72, 0)
    tick.rotation.z = a
    tick.scale.set(j % 4 ? 0.22 : 0.56, j % 4 ? 0.1 : 0.34, 0.27)
    tick.updateMatrix()
    motes.setMatrixAt(j, tick.matrix)
  }
  group.add(motes)
  return { group }
}
function beam() {
  const group = new T.Group()
  const box = new T.BoxGeometry(34, 1, 1)
  for (const [w, c, alpha] of [
    [1.68, 0xff1246, 0.22],
    [0.78, 0xff0036, 0.95],
    [0.24, 0xffe7cf, 1],
  ]) {
    const mesh = new T.Mesh(
      box,
      new T.MeshBasicMaterial({ color: c, transparent: true, opacity: alpha, depthWrite: false }),
    )
    mesh.scale.set(1, w, w)
    mesh.renderOrder = 10 - w
    group.add(mesh)
  }
  return { group }
}
function bolt() {
  const group = new T.Group()
  const orb = new T.SphereGeometry(1, 12, 8)
  for (const [r, c, opacity] of [
    [0.88, 0xff1033, 0.22],
    [0.49, 0xff0042, 1],
    [0.32, 0xffe89e, 1],
  ]) {
    const mesh = new T.Mesh(
      orb,
      new T.MeshBasicMaterial({ color: c, transparent: true, opacity, depthWrite: false }),
    )
    mesh.renderOrder = 9 - r
    mesh.scale.setScalar(r)
    group.add(mesh)
  }
  return { group }
}
function shot() {
  const group = new T.Group()
  for (const side of [-1, 1]) {
    for (const [r, c, op] of [
      [0.15, 0x00faff, 0.55],
      [0.069, 0xedffff, 1],
    ]) {
      const mesh = new T.Mesh(
        new T.BoxGeometry(r * 2, r * 2, 2.38),
        new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false }),
      )
      mesh.position.x = side * 0.57
      group.add(mesh)
    }
  }
  return { group }
}
function sparks(scene) {
  const rand = random(82)
  const particles = []
  const mesh = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 480)
  mesh.frustumCulled = false
  const item = new T.Object3D()
  scene.add(mesh)
  function emit({ x, y, z, name }) {
    const ring = name === 'gate' || name === 'pickup'
    const large = name === 'bossDown'
    const colors = ring
      ? [0xffffca, 0xffb41c, 0xfff14f]
      : name === 'boost'
        ? [0x4bfff3, 0xe4ffff, 0x12c6ff]
        : [0xff551a, 0xffbf00, 0xffefd0, 0xe93624]
    const n = large ? 345 : name === 'hit' ? 6 : ring ? 60 : 74
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2,
        cos = Math.cos(a),
        sin = Math.sin(a)
      const r = (rand() + 0.18) * (large ? 30 : name === 'hit' ? 4 : 10)
      const life = (0.35 + rand() * 0.5) * (large ? 2 : name === 'hit' ? 0.41 : 1)
      particles.push({
        x: x + (ring ? cos * 3.32 : 0),
        y: y + (ring ? sin * 3.32 : 0),
        z,
        dx: r * cos,
        dy: r * sin,
        dz: rand() * r,
        life,
        total: life,
        color: new T.Color(colors[i % colors.length]),
        size: (0.13 + rand() * 0.29) * (large ? 2.2 : ring ? 0.55 : 1),
        a,
      })
    }
  }
  function advance(dt) {
    let count = 0
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]
      p.life -= dt
      if (p.life <= 0 || count >= 480) {
        particles.splice(i, 1)
        continue
      }
      const k = p.life / p.total
      p.x += dt * p.dx * k
      p.y += dt * p.dy * k
      p.z += dt * (p.dz + 6)
      item.position.set(p.x, p.y, p.z)
      item.rotation.set(0.2 * k, 0.1, p.a)
      item.scale.set(2.77 * k, 0.68, 1).multiplyScalar(p.size * k)
      item.updateMatrix()
      mesh.setMatrixAt(count, item.matrix)
      mesh.setColorAt(count++, p.color)
    }
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  return { emit, advance }
}

export function createBattle(scene) {
  const pools = {}
  const particles = sparks(scene)
  const rand = random(50)
  const streaks = new T.InstancedMesh(
    new T.BoxGeometry(0.025, 0.025, 1),
    new T.MeshBasicMaterial({ color: 0xc7ffff, transparent: true, opacity: 0.6, depthWrite: false }),
    88,
  )
  const coords = Array.from({ length: 88 }, () => [rand() * 36 - 18, rand() * 18 - 7, rand() * 45])
  const temp = new T.Object3D()
  scene.add(streaks)
  streaks.frustumCulled = false
  function spawn(name, pos, factory) {
    pools[name] ??= { count: 0, objects: [] }
    const pool = pools[name]
    let entry = pool.objects[pool.count++]
    if (!entry) {
      entry = factory(name)
      pool.objects.push(entry)
      scene.add(entry.group)
    }
    entry.group.visible = true
    entry.group.position.copy(pos)
    return entry
  }
  return (g, t, dt, reduced) => {
    for (const pool of Object.values(pools)) {
      for (let i = 0; i < pool.count; i++) pool.objects[i].group.visible = false
      pool.count = 0
    }
    if (g) {
      for (const ev of g.events)
        if (['gate', 'hit', 'boost', 'explode', 'bossDown', 'hurt'].includes(ev.name)) particles.emit(ev)
      for (const e of g.targets) {
        if (e.age < 0) continue
        const foe = spawn(e.type, e, createFoe)
        foe.group.rotation.set(0, e.tilt * 0.85, e.tilt)
        foe.update(
          t,
          1 - e.hp / e.max,
          e.charge,
          reduced ? 0 : e.hit ** 3 * (e.type === 'boss' ? 0.19 : 0.48),
        )
      }
      for (const a of g.gates) {
        if (!a.taken) spawn('ring', a, hoop).group.rotation.z = t * 0.97
      }
      for (const a of g.shots) {
        const obj = spawn('shot', a, shot).group
        obj.lookAt(a.target.x, a.target.y, a.target.z)
        obj.scale.setScalar(a.power === 2 ? 1.62 : 1)
      }
      for (const a of g.bolts) spawn('bolt', a, bolt)
      for (const a of g.beams) spawn('beam', a, beam)
    }
    streaks.visible = !!g && !reduced
    if (streaks.visible) {
      let i = 0
      for (const [x, y, z] of coords) {
        if (!g.burst && i > 27) break
        temp.position.set(x + g.player.x, y + g.player.y, ((z + g.travel * (g.burst ? 1.8 : 1)) % 45) - 36)
        temp.scale.set(1, 1, g.burst ? 3.4 : 1)
        temp.updateMatrix()
        streaks.setMatrixAt(i++, temp.matrix)
      }
      streaks.count = i
      streaks.instanceMatrix.needsUpdate = true
    }
    particles.advance(g ? dt : 10)
  }
}
