import * as THREE from 'three'

// Armor uses a single flat-shaded vertex palette. Heat vents are overbright so
// their color holds up in the blue fill light on the underside of the wings.
const ink = 0x0e0a2b
const joint = 0x241942
const shadow = 0x362364
const violet = 0x6046a1
const pearl = 0xaea4e6
const gold = 0xffaa3c
const hot = new THREE.Color(3, 0.014, 0.13)
const arc = new THREE.Color(4, 0.26, 0.45)
const white = new THREE.Color(3, 1.6, 1.4)
const tau = 2 * Math.PI
const polar = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z]

// Build each rigid, animated part as one mesh. All hulls share the same
// coordinates in the front elevation (+Z toward the player).
class Panels {
  positions = []
  colors = []
  tint = new THREE.Color()
  sign = 1

  pair(build) {
    for (this.sign of [-1, 1]) build()
    this.sign = 1
  }

  tri(color, a, b, c) {
    this.tint.set(color)
    for (const [x, y, z] of this.sign > 0 ? [a, b, c] : [c, b, a]) {
      this.positions.push(x * this.sign, y, z)
      this.colors.push(this.tint.r, this.tint.g, this.tint.b)
    }
  }

  // Convex armored plate. Points may recede from the front rim at the tip.
  plate(color, z, height, points, ridge) {
    const rim = points.map(([x, y, dz = 0]) => [x, y, z + dz])
    let x = 0
    let y = 0
    let area = 0
    for (const [i, p] of rim.entries()) {
      const q = rim[(i + 1) % rim.length]
      x += p[0]
      y += p[1]
      area += p[0] * q[1] - p[1] * q[0]
    }
    if (area < 0) rim.reverse()
    const [cx, cy] = ridge ?? [x / rim.length, y / rim.length]
    const cap = [cx, cy, z + height]
    const back = [cx, cy, z - height * 1.6]
    for (const [i, p] of rim.entries()) {
      const q = rim[(i + 1) % rim.length]
      this.tri(color, p, q, cap)
      this.tri(ink, q, p, back)
    }
  }

  ring(color, inner, outer, z, n = 32, start = 0, length = tau, bevel = 0) {
    for (let i = 0; i < n; i++) {
      const a = start + (length * i) / n
      const b = start + (length * (i + 1)) / n
      const p = polar(inner, a, z + bevel)
      const q = polar(outer, a, z)
      const r = polar(outer, b, z)
      const s = polar(inner, b, z + bevel)
      this.tri(color, p, q, r)
      if (inner > 0) this.tri(color, r, s, p)
    }
  }

  geometry() {
    const mesh = new THREE.BufferGeometry()
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    mesh.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    mesh.computeVertexNormals()
    return mesh
  }
}

function hull(type) {
  const p = new Panels()
  const boss = type === 'boss'
  const heavy = type !== 'scout'
  const shoulder = heavy ? 2.3 : 1.62
  p.plate(ink, 0, 1.5, [
    [-shoulder, 0.5],
    [0, 1.45],
    [shoulder, 0.5],
    [1.15, -1],
    [0, -1.9],
    [-1.15, -1],
  ])
  p.plate(shadow, 0.5, 0.7, [
    [0, 1.8],
    [1.5, 0.25],
    [0, -2.1],
    [-1.5, 0.25],
  ])
  p.pair(() => {
    // Swept cheek fins and the two bright cuts underneath the brow.
    p.plate(joint, 0.48, 0.6, [
      [0.7, 0.25],
      [shoulder, 0.52],
      [1.6, -1.04],
      [0.64, -1.62],
    ])
    p.plate(violet, 1.0, 0.3, [
      [0.78, 0.52],
      [shoulder + 0.18, 1.22, -0.75],
      [1.6, 0.32],
      [0.65, -0.03],
    ])
    p.plate(hot, 1.13, 0.04, [
      [0.7, 0.09],
      [1.95, 0.51],
      [1.51, 0.04],
      [0.7, -0.17],
    ])
    p.plate(gold, 1.12, 0.08, [
      [0.86, -0.34],
      [1.44, -0.09],
      [0.58, -1.24],
    ])
    if (heavy) {
      p.plate(ink, 0.3, 0.65, [
        [1.35, 0.11],
        [2.64, 0.75],
        [2.79, -1.35],
        [1.25, -2.64],
      ])
      p.plate(violet, 0.74, 0.3, [
        [1.66, -0.15],
        [2.64, 0.51],
        [2.48, -0.95],
        [1.25, -2.64],
      ])
      p.plate(hot, 0.99, 0.04, [
        [1.91, -0.65],
        [2.4, -0.35],
        [1.5, -1.96],
      ])
    }
    if (boss) {
      // A deep shoulder socket connects all three wings even when banking.
      p.plate(joint, -1.7, 1.9, [
        [0, 1],
        [2.96, 1.43],
        [3.7, -0.25],
        [2.23, -1.83],
        [0, -0.8],
      ])
      // Golden ear plumes, dark inset and beveled outer crown.
      p.plate(gold, 0.5, 0.35, [
        [0.18, 1.06],
        [2.68, 2.99, -0.91],
        [1.65, 0.95],
        [0.92, 0.55],
      ])
      p.plate(shadow, 0.84, 0.24, [
        [0.08, 0.95],
        [2.21, 2.37, -0.56],
        [1.5, 1.01],
        [0.59, 0.4],
      ])
      p.plate(gold, 0.34, 0.18, [
        [0.98, -0.94],
        [1.63, -1.51],
        [0.55, -3.19, -0.55],
      ])
    }
  })
  p.plate(boss ? gold : violet, 0.87, 0.45, [
    [0, boss ? 3.47 : 1.78, -0.73],
    [0.59, 1.03],
    [0, 0.57],
    [-0.59, 1.03],
  ])
  p.plate(boss ? gold : shadow, 1, 0.49, [
    [0, -0.1],
    [0.63, -0.84],
    [0, boss ? -3.54 : -2.09, -0.46],
    [-0.63, -0.84],
  ])
  p.plate(hot, 1.55, 0.05, [
    [0, -0.54],
    [0.22, -1.1],
    [0, -1.79],
    [-0.22, -1.1],
  ])
  p.ring(ink, 0, 1.04, 1.43, 12, 0, tau, 0.24)
  p.ring(boss ? gold : pearl, 0.81, 1, 1.5, 12, 0, tau, 0.17)
  p.ring(joint, 0.68, 0.81, 1.67, 12, 0, tau, -0.09)
  return p.geometry()
}

function iris() {
  const p = new Panels()
  p.ring(hot, 0, 0.69, 0, 16, 0, tau, 0.16)
  p.ring(arc, 0.24, 0.57, 0.13, 16, 0, tau, 0.08)
  p.plate(white, 0.23, 0.09, [
    [0, 0.61],
    [0.28, 0],
    [0, -0.61],
    [-0.28, 0],
  ])
  return p.geometry()
}

function scout() {
  const p = new Panels()
  p.plate(ink, 0, 0.51, [
    [0.7, 0.54],
    [3.25, 1.27],
    [5.96, 2.04, -1],
    [3.67, -0.55],
    [1.1, -0.83],
  ])
  p.plate(hot, 0.31, 0.1, [
    [2.01, 0.08],
    [5.4, 1.2, -0.62],
    [3.53, -0.27],
    [2.34, -0.43],
  ])
  p.plate(shadow, 0.4, 0.54, [
    [1.02, 0.4],
    [2.43, 1.16],
    [6, 2.29, -1.72],
    [4.02, 0.84],
    [1.56, -0.02],
  ])
  p.plate(violet, 0.85, 0.16, [
    [1.61, 0.76],
    [2.7, 1.36],
    [5.41, 2.04, -1.3],
    [2.95, 0.57],
  ])
  p.plate(gold, 0.79, 0.07, [
    [2.99, 1.03],
    [6, 2.32, -1.64],
    [4.53, 1.39, -0.54],
  ])
  p.plate(joint, 0.1, 0.35, [
    [1.58, -0.05],
    [3.52, -0.11],
    [4.58, -1.21, -1.4],
    [2.26, -0.91],
  ])
  return p.geometry()
}

function guard() {
  const p = new Panels()
  p.plate(ink, 0, 0.6, [
    [0.93, 0.85],
    [4.46, 1.66],
    [5.73, 0.32],
    [5.95, -1.95],
    [1.56, -1.03],
  ])
  p.plate(shadow, 0.48, 0.62, [
    [1.59, 0.82],
    [4.62, 1.59],
    [5.36, 0.12],
    [4.29, -1.41],
    [2.67, -0.95],
  ])
  p.plate(ink, 1.16, 0.15, [
    [2.79, 0.66],
    [4.47, 0.8],
    [4.69, -0.02],
    [3.04, -0.43],
  ])
  for (let i = 0; i < 3; i++) {
    const x = 2.92 + 0.48 * i
    p.plate(hot, 1.35, 0.08, [
      [x, 0.71],
      [x + 0.36, 0.79],
      [x + 0.59, -0.15],
      [x + 0.24, -0.23],
    ])
  }
  p.plate(violet, 1.09, 0.4, [
    [1.22, 0.6],
    [2.75, 2.31],
    [4.56, 2.01],
    [5.21, 0.88],
    [2.58, 0.46],
  ])
  p.plate(gold, 1.28, 0.11, [
    [2.62, 2.14],
    [2.81, 2.38],
    [4.66, 2.11],
    [5.21, 0.88],
  ])
  p.plate(pearl, 1.41, 0.05, [
    [1.64, 0.95],
    [2.76, 2.24],
    [3.3, 1.87],
  ])
  p.plate(joint, 0.96, 0.59, [
    [4.24, 1.07],
    [5.67, 0.77],
    [6, -2.83, -1.36],
    [4.96, -1.22],
  ])
  p.plate(hot, 1.23, 0.08, [
    [4.94, -0.48],
    [5.43, -0.87],
    [6, -2.83, -1.43],
  ])
  return p.geometry()
}

// One articulated pinion, repeated with different lengths and angles.
function pinion() {
  const p = new Panels()
  p.plate(ink, -0.28, 0.75, [
    [1, 0.69],
    [5.6, 1.28],
    [11.6, 0.71, -0.77],
    [7.84, -0.78],
    [2.36, -1.18],
  ])
  p.plate(hot, 0.44, 0.15, [
    [2.11, 0.06],
    [10.36, 0.4, -0.57],
    [5.16, -0.64],
    [3.76, -0.67],
  ])
  p.plate(arc, 0.63, 0.03, [
    [4.15, -0.12],
    [8.8, 0.11, -0.41],
    [4.25, -0.31],
  ])
  p.plate(
    shadow,
    0.44,
    0.73,
    [
      [1.02, 0.71],
      [4.26, 1.88],
      [12.29, 1.02, -1.46],
      [8.65, 0.35],
      [3.14, -0.07],
    ],
    [4.8, 1.02],
  )
  p.plate(violet, 1.06, 0.33, [
    [4.02, 1.24],
    [5.04, 1.78],
    [10.99, 1.21, -1.05],
    [8.15, 0.81, -0.3],
  ])
  p.plate(gold, 0.9, 0.13, [
    [6.14, 1.66],
    [12.47, 1.36, -1.59],
    [10.09, 0.91, -0.68],
  ])
  p.plate(joint, 0.58, 0.41, [
    [2.02, 0.23],
    [4.78, 0.23],
    [6.45, -1.13],
    [3.62, -1.07],
  ])
  p.plate(gold, 0.84, 0.1, [
    [4.22, -0.52],
    [6.45, -1.14],
    [3.87, -1.04],
  ])
  p.plate(violet, 1.2, 0.51, [
    [1.73, 0.74],
    [3.44, 2.07],
    [5.13, 1.74],
    [3.77, 0.06],
    [2.24, -0.67],
  ])
  p.plate(pearl, 1.46, 0.05, [
    [2.33, 1.23],
    [3.5, 2.04],
    [4.76, 1.79],
  ])
  p.plate(hot, 1.7, 0.07, [
    [2.94, 0.3],
    [3.45, 1.47],
    [3.66, 0.8],
  ])
  return p.geometry()
}

function halo() {
  const p = new Panels()
  p.ring(gold, 4.94, 5.04, 0, 72, 0, tau, 0.08)
  p.ring(hot, 4.48, 4.57, -0.04, 72)
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12
    p.ring(joint, 4.7, 5.14, 0.12, 4, a - 0.19, 0.38, 0.18)
    p.ring(gold, 4.91, 5.13, 0.27, 4, a - 0.19, 0.38, 0.08)
    p.plate(gold, 0.41, 0.21, [
      polar(4.26, a, 0),
      polar(5.09, a + 0.069, 0),
      polar(i % 3 ? 5.65 : 6.56, a, 0),
      polar(5.09, a - 0.069, 0),
    ])
    p.plate(hot, 0.63, 0.06, [
      polar(4.69, a, 0),
      polar(5.06, a + 0.037, 0),
      polar(5.36, a, 0),
      polar(5.06, a - 0.037, 0),
    ])
  }
  return p.geometry()
}

function radiance() {
  const size = 64
  const pixels = new Uint8Array(size * size * 4).fill(255)
  for (let i = 0; i < size * size; i++) {
    const x = ((i % size) + 0.5) / size - 0.5
    const y = (Math.floor(i / size) + 0.5) / size - 0.5
    pixels[i * 4 + 3] = 255 * Math.max(0, 1 - 2 * Math.hypot(x, y)) ** 3
  }
  const map = new THREE.DataTexture(pixels, size, size)
  map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
}

const cache = new Map()
function shared(build) {
  if (!cache.has(build)) cache.set(build, build())
  return cache.get(build)
}

const craft = {
  scout: { scale: 0.4, wings: scout, body: () => hull('scout') },
  guard: { scale: 7 / 12, wings: guard, body: () => hull('guard') },
  boss: { scale: 1.1, wings: pinion, body: () => hull('boss') },
}

// Each instance owns its materials, so flashes and charge telegraphs can
// overlap freely while reusing the meshes between waves.
export function createFoe(type) {
  const { scale, wings, body } = craft[type]
  const boss = type === 'boss'
  const group = new THREE.Group()
  const model = new THREE.Group()
  model.scale.setScalar(scale)
  group.add(model)

  const armor = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x3e3258, shininess: 18 })
  const energy = new THREE.MeshBasicMaterial({ vertexColors: true })
  function add(build, material = armor) {
    const mesh = new THREE.Mesh(shared(build), material)
    model.add(mesh)
    return mesh
  }
  add(body)
  const eye = add(iris, energy)
  eye.position.z = 1.72
  const crown = boss && add(halo)
  if (crown) {
    crown.position.z = -6.4
    crown.scale.setScalar(1.1)
  }

  const fins = []
  for (const sign of [-1, 1]) {
    for (let i = 0; i < (boss ? 3 : 1); i++) {
      const mesh = add(wings)
      const span = 1 - i * 0.12
      mesh.scale.set(sign * span, span, span)
      if (boss) mesh.position.set(sign * 0.58, 0, -0.65 - i * 1.22)
      fins.push({ sign, i, mesh })
    }
  }
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: shared(radiance),
      color: 0xff185a,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  glow.position.z = 2.16
  model.add(glow)

  function update(t, damage = 0, charge = 0, hitFlash = 0) {
    const pulse = Math.sin(t * 6) * 0.05
    const heat = damage * 0.15 + charge
    armor.emissive.setRGB(hitFlash * 2 + heat * 0.19, hitFlash * 1.4, hitFlash * 1.7 + heat * 0.025)
    eye.scale.setScalar(1 + pulse + heat * 0.53)
    glow.scale.setScalar(6.6 + pulse * 2 + heat * 5)
    glow.material.opacity = 0.65 + heat * 0.35
    if (crown) crown.rotation.z = t * 0.32 + damage * 1.8 + charge * 0.62
    for (const { sign, i, mesh } of fins) {
      const flap = Math.sin(t * (boss ? 1.75 : 3.1) - i * 0.68)
      const angle = boss ? (1 - i) * (0.43 + charge * 0.2) : charge * 0.24
      mesh.rotation.z = sign * (angle + flap * (type === 'guard' ? 0.045 : 0.097))
      mesh.rotation.y = sign * (0.12 - 0.09 * charge + 0.07 * flap)
    }
  }
  update(0)
  return { group, update }
}
