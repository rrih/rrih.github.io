import * as T from 'three'
import { random } from './sky.js'

// Bake the stone, grass, trees, ruins and foam of each island in one draw.
class Terrain {
  vertices = []
  colors = []
  tri(a, b, c, color, k = 1) {
    this.vertices.push(...a, ...b, ...c)
    const shade = new T.Color(color).multiplyScalar(k)
    for (let j = 0; j < 3; j++) this.colors.push(shade.r, shade.g, shade.b)
  }
  quad(a, b, c, d, color, k = 1) {
    this.tri(a, b, c, color, k)
    this.tri(a, c, d, color, k)
  }
  frustum(x, y, z, r, s, h, color, n = 7) {
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n,
        b = ((i + 1) * Math.PI * 2) / n
      const point = (angle, r, y) => [x + Math.cos(angle) * r, y, z + Math.sin(angle) * r]
      const bright = 0.61 + 0.35 * Math.cos(a + 2)
      this.quad(point(a, r, y), point(b, r, y), point(b, s, y + h), point(a, s, y + h), color, bright)
      if (s) this.tri(point(a, s, y + h), point(b, s, y + h), [x, y + h, z], color)
    }
  }
  mesh() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.vertices, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    return new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  }
}
const chalk = 0xfff3d6
function island(seed, r, h, kind) {
  const rand = random(seed)
  const field = new Terrain()
  const parts = new T.Group()
  const top = h - 9
  const floating = kind === 'sky'
  const n = 19
  const points = []
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n
    const size = r * (0.74 + rand() * 0.32)
    const x = Math.cos(a) * size,
      z = Math.sin(a) * size
    points.push([
      [x * 1.22, -8.95, z * 1.22],
      [x * 0.95, -8.93, z * 0.95],
      [x * (floating ? 0.18 : 1.01), floating ? top - r * 1.34 : -9.1, z * (floating ? 0.18 : 1.01)],
      [x * 0.82, floating ? top - r * 0.65 : top - h * (0.33 + rand() * 0.24), z * 0.82],
      [x, top - 0.65 - rand() * 0.7, z],
      [x * 1.04, top - 0.19, z * 1.04],
      [x * 0.96, top + 0.16 + rand() * 0.31, z * 0.96],
      [x * 0.72, top + 0.6, z * 0.72],
    ])
  }
  const stones = [0x425684, 0x616993, 0x3f5776, 0x385877, 0x647ca0]
  const greens = [0xa4df5a, 0x84ce47, 0x6bc449]
  for (let i = 0; i < n; i++) {
    const p = points[i],
      q = points[(i + 1) % n]
    const lit = 0.67 + 0.37 * Math.cos((i * Math.PI * 2) / n + 2.3)
    const color = stones[Math.floor(rand() * stones.length)]
    if (!floating) {
      field.quad(p[0], q[0], q[1], p[1], 0x41f2e1)
      field.tri(p[0], q[1], p[1], 0xecffff)
    }
    field.quad(p[2], q[2], q[3], p[3], 0x2c456c, lit)
    field.tri(p[3], q[3], p[4], color, lit)
    field.tri(q[3], q[4], p[4], color, lit * 1.36)
    field.quad(p[4], q[4], q[5], p[5], 0x316453, lit)
    field.quad(p[5], q[5], q[6], p[6], 0x66a934, lit)
    field.quad(p[6], q[6], q[7], p[7], greens[i % 3])
    field.tri(p[7], q[7], [0, top + 0.68, 0], 0x95d951)
    if (rand() < 0.6) {
      const [x, y, z] = p[6]
      field.frustum(x * 0.96, y - r * 0.19, z * 0.96, r * 0.055, r * 0.1, r * 0.22, 0x5ab447, 6)
    }
  }
  for (let i = 0; i < r * 1.6; i++) {
    const a = rand() * Math.PI * 2,
      d = r * (0.32 + 0.49 * rand()),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d
    const size = (0.4 + rand() * 0.95) * Math.min(r * 0.16, 1.75)
    const tree = rand() < 0.55
    const col = tree ? (rand() > 0.4 ? 0x13845e : 0x176d65) : rand() > 0.17 ? 0x4fbb3d : 0xff7a51
    field.frustum(x, top + 0.15, z, 0.14 * size, 0.1 * size, size, 0x674436, 4)
    field.frustum(x, top + 0.55 * size, z, 0.35 * size, (tree ? 0.5 : 0.92) * size, 1.19 * size, col)
    field.frustum(
      x,
      top + 1.74 * size,
      z,
      (tree ? 0.5 : 0.92) * size,
      tree ? 0 : size * 0.42,
      (tree ? 2.41 : 0.7) * size,
      col,
      7,
    )
  }
  let rotor
  const y = top + 0.58
  if (kind === 'mill') {
    const radius = Math.min(r * 0.21, 3.25)
    const pivot = y + radius * 3.5
    field.frustum(0, y, 0, radius * 1.27, radius * 0.75, 4 * radius, chalk, 12)
    field.frustum(0, pivot, 0, radius * 0.89, radius * 0.89, 0.25 * radius, 0xef7843, 12)
    field.frustum(0, pivot + 0.4 * radius, 0, radius * 1.13, 0, 1.55 * radius, 0xf84d25, 12)
    for (let i = -1; i <= 1; i++) {
      const x = i * radius * 0.61
      field.quad(
        [x - 0.27, pivot - radius, x === 0 ? radius : radius * 0.84],
        [x + 0.27, pivot - radius, radius],
        [x + 0.27, pivot - 1.75 * radius, radius],
        [x - 0.27, pivot - 1.75 * radius, radius],
        0x32608c,
      )
    }
    const blades = new Terrain()
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2
      const pt = (x, y) => [
        radius * (x * Math.cos(a) - y * Math.sin(a)),
        radius * (x * Math.sin(a) + y * Math.cos(a)),
        x === 2.7 || x === 2.94 ? 0.012 : 0,
      ]
      blades.quad(pt(0.16, 0), pt(3.2, 0), pt(3.2, 0.72), pt(0.63, 0.31), 0xfffee4)
      blades.quad(pt(0.02, -0.14), pt(3.24, -0.14), pt(3.24, 0.01), pt(0.02, 0.01), 0x98432d)
      blades.quad(pt(2.7, 0.01), pt(2.94, 0.01), pt(2.94, 0.68), pt(2.7, 0.64), 0xff6334)
    }
    rotor = blades.mesh()
    rotor.position.set(0, pivot, radius * 1.4)
    parts.add(rotor)
  } else if (kind === 'arch' || kind === 'sky') {
    const k = r * 0.58
    for (let j = 0; j < 13; j++) {
      if (j === 5 && kind === 'sky') continue
      const a = (j * Math.PI) / 13,
        b = ((j + 1) * Math.PI) / 13 - 0.017
      const pt = (a, m, z) => [Math.cos(a) * k * m, y + Math.sin(a) * k * m, z * k]
      field.quad(
        pt(a, 1, 0.13),
        pt(b, 1, 0.13),
        pt(b, 0.74, 0.13),
        pt(a, 0.74, 0.13),
        j === 6 ? 0xffac29 : chalk,
      )
      field.quad(pt(a, 1, -0.13), pt(b, 1, -0.13), pt(b, 1, 0.13), pt(a, 1, 0.13), chalk, 0.9)
      field.quad(pt(a, 0.74, -0.13), pt(b, 0.74, -0.13), pt(b, 0.74, 0.13), pt(a, 0.74, 0.13), chalk, 0.48)
    }
    for (const side of [-1, 1]) {
      field.frustum(side * k * 0.87, y - 0.15, 0, 0.22 * k, 0.19 * k, 0.28 * k, chalk)
      field.frustum(side * k * 0.87, y + 0.28 * k, 0, 0.26 * k, 0.26 * k, 0.072 * k, 0xffac29)
    }
  } else {
    for (let j = -1; j <= 1; j++) {
      const x = j * r * 0.41,
        height = r * (0.32 + rand() * 0.67)
      field.frustum(x, y, 0, r * 0.14, r * 0.103, height, chalk)
      field.frustum(x, y + height, 0, r * 0.15, r * 0.15, r * 0.056, 0xfbd078)
      field.frustum(x, y + height + r * 0.056, 0, r * 0.15, r * 0.12, r * 0.055, chalk)
    }
  }
  if (r > 7 && kind !== 'ruin') {
    // Cascades tumble past the broken rock face, with luminous foam at sea level.
    for (let i = -7; i <= 7; i++) {
      const x = r * i * 0.033,
        z = r * (1.1 - 0.002 * i * i)
      const x1 = x + r * 0.036
      const color = [0x90f4ff, 0x56ddfa, 0xd5fcff, 0x38c8fc][Math.floor(rand() * 4)]
      field.quad([x, y, r * 0.55], [x1, y, r * 0.55], [x1, y, z], [x, y, z], color)
      field.quad([x, y, z], [x1, y, z], [x1, -9, z + 0.8], [x, -9, z + 0.8], color)
      field.frustum(x, -8.91, z + 0.7, r * 0.104, r * 0.045, rand() * 1.35, 0xddffff)
    }
  }
  parts.add(field.mesh())
  parts.userData.rotor = rotor
  return parts
}

export function createIsles(scene) {
  const rand = random(1981)
  const islands = []
  function add(x, z, r, h, kind) {
    const mesh = island(++add.seed, r, h, kind)
    mesh.rotation.y = x > 0 ? -0.6 : 0.67
    mesh.position.set(x, 0, z)
    scene.add(mesh)
    islands.push({ mesh, z, r, h, waterfall: r > 7 && kind !== 'ruin' })
  }
  add.seed = 884
  add(43, -45, 10, 19, 'mill')
  add(-57, -57, 12, 14, 'arch')
  add(53, -105, 12, 37, 'sky')
  add(-91, -120, 19, 28, 'mill')
  add(-24, -152, 6, 12, 'ruin')
  add(28, -175, 11, 14, 'arch')
  add(-41, -217, 13, 34, 'sky')
  add(44, -244, 15, 23, 'mill')
  add(-30, -284, 10, 16, 'mill')
  add(26, -318, 9, 24, 'ruin')
  add(-51, -355, 22, 23, 'arch')
  add(45, -385, 17, 40, 'sky')
  add(-27, -413, 9, 14, 'ruin')
  for (let i = 0; i < 19; i++) {
    add(
      (i % 2 ? 1 : -1) * (78 + rand() * 87),
      -i * 23,
      12 + rand() * 25,
      15 + rand() * 57,
      ['sky', 'arch', 'mill', 'ruin'][i % 4],
    )
  }
  const range = new Terrain()
  for (let i = 0; i < 64; i++) {
    const r = 21 + rand() * 42
    range.frustum(
      -480 + rand() * 960,
      -10,
      -285 - rand() * 116,
      r,
      rand() * 13,
      17 + rand() * 65,
      0x326794,
      7,
    )
  }
  scene.add(range.mesh())
  const flyers = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0x214a68 }),
    68,
  )
  const birds = Array.from({ length: 34 }, (_, i) => [
    rand() * 30 + (i < 13 ? -42 : 3),
    rand() * 5 + 7 + (i < 13 ? 5 : 0),
    -20 - rand() * 87,
    rand() * 6,
  ])
  const matrix = new T.Object3D()
  scene.add(flyers)
  flyers.frustumCulled = false
  // A single pool of moving highlights follows the near cascades, matching
  // the slope of each fall without updating the baked island geometry.
  const water = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: 0xf2ffff, transparent: true, opacity: 0.68, depthWrite: false }),
    720,
  )
  water.frustumCulled = false
  scene.add(water)
  const drops = Array.from({ length: 40 }, () => [
    Math.floor(rand() * 15) - 7,
    rand(),
    0.65 + rand() * 0.6,
    rand(),
  ])
  let nightMode
  return (t, distance, expert) => {
    if (nightMode !== expert) {
      nightMode = expert
      for (const { mesh } of islands) {
        for (const part of mesh.children) part.material.color.setHex(expert ? 0x9bafff : 0xffffff)
      }
    }
    let count = 0
    for (const { mesh, z, r, h, waterfall } of islands) {
      mesh.position.z = 65 - ((((65 - z - distance) % 450) + 450) % 450)
      if (mesh.userData.rotor) mesh.userData.rotor.rotation.z = t * 0.72
      if (!waterfall || mesh.position.z < -125 || mesh.position.z > 11) continue
      matrix.rotation.set(0, mesh.rotation.y, 0)
      for (const [i, offset, speed, spread] of drops) {
        const u = ((t * speed * 10) / h + offset) % 1
        const x = r * (i + spread) * 0.033
        const depth = r * (1.1 - 0.002 * i * i) + u * 0.8 + 0.087
        matrix.position
          .set(x, h - 8.42 - u * (h + 0.58), depth)
          .applyQuaternion(mesh.quaternion)
          .add(mesh.position)
        matrix.scale.set(r * 0.006, Math.min(1.6, 0.25 + u * u * 2.5) * speed, 0.034)
        matrix.updateMatrix()
        water.setMatrixAt(count++, matrix.matrix)
      }
    }
    water.count = count
    water.instanceMatrix.needsUpdate = true
    matrix.rotation.set(0, 0, 0)
    for (let i = 0; i < birds.length; i++) {
      const [x, y, z, a] = birds[i]
      for (let j = 0; j < 2; j++) {
        const angle = 0.18 + Math.sin(t * 4 + a) * 0.36,
          side = j * 2 - 1
        matrix.rotation.z = side * angle
        matrix.scale.set(0.34, 0.052, 0.13)
        matrix.position.set(
          x + Math.sin(t * 0.24 + a) * 4 + side * 0.26,
          y + Math.cos(t + a) * 0.46,
          22 - ((((22 - z - distance) % 237) + 237) % 237),
        )
        matrix.updateMatrix()
        flyers.setMatrixAt(i * 2 + j, matrix.matrix)
      }
    }
    flyers.instanceMatrix.needsUpdate = true
  }
}
