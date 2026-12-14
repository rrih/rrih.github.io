import * as THREE from 'three'

const ivory = 0xfffbec,
  pearl = 0xdee6ed,
  silver = 0x879eb7
const ink = 0x0e1932,
  gunmetal = 0x263654,
  slate = 0x435978
const vermilion = 0xff4116,
  orange = 0xff6c19,
  crimson = 0xbc1724,
  amber = 0xffb033
const plasma = 0x28eeff,
  whiteLight = 0xe0ffff

// The interceptor is drawn in aircraft space. All panels, seams and markings
// share two geometry buffers so painting a new panel doesn't add a draw call.
function airframe(group) {
  const shell = { xyz: [], rgb: [] }
  const lights = { xyz: [], rgb: [] }
  const color = new THREE.Color()
  function face(paint, ...points) {
    const { xyz, rgb } = paint === plasma || paint === whiteLight ? lights : shell
    color.setHex(paint)
    for (let i = 2; i < points.length; i++) {
      for (const p of [points[0], points[i - 1], points[i]]) {
        xyz.push(...p)
        rgb.push(color.r, color.g, color.b)
      }
    }
  }

  // Cross sections list [z, half-width, bottom, top]. Run the same
  // chamfered octagons through the bodywork, canopy and engine housings.
  function hull(cx, stations, paints) {
    let last
    for (const [z, w, b, t] of stations) {
      const lip = (t - b) * 0.26
      const ring = [
        [-0.57 * w, t],
        [0.57 * w, t],
        [w, t - lip],
        [w, b + lip],
        [0.57 * w, b],
        [-0.57 * w, b],
        [-w, b + lip],
        [-w, t - lip],
      ].map(([x, y]) => [cx + x, y, z])
      if (last) {
        for (let i = 0; i < 8; i++) {
          const j = (i + 1) % 8
          face(paints[Math.min(i, 8 - i)] ?? paints.at(-1), last[i], last[j], ring[j], ring[i])
        }
      } else face(paints.at(-1), ...ring)
      last = ring
    }
    face(paints.at(-1), ...last)
  }

  hull(
    0,
    [
      [-2.53, 0.025, -0.075, -0.03],
      [-1.3, 0.34, -0.24, 0.19],
      [-0.24, 0.48, -0.36, 0.27],
      [0.86, 0.39, -0.26, 0.18],
      [1.33, 0.19, -0.13, 0.06],
    ],
    [pearl, silver, gunmetal, ink],
  )
  hull(
    0,
    [
      [-2.55, 0.01, -0.035, -0.01],
      [-2.09, 0.16, -0.09, 0.11],
      [-1.2, 0.35, -0.08, 0.26],
      [-0.14, 0.46, -0.09, 0.33],
      [0.64, 0.37, -0.085, 0.27],
      [1.31, 0.16, -0.025, 0.11],
    ],
    [ivory, pearl, vermilion, crimson, gunmetal],
  )
  hull(
    0,
    [
      [-2.56, 0.015, -0.058, 0],
      [-2.12, 0.16, -0.1, 0.112],
    ],
    [vermilion, orange, crimson, ink],
  )

  // Framed glass with sky-coloured facets.
  hull(
    0,
    [
      [-1.66, 0.07, 0.17, 0.205],
      [-0.81, 0.34, 0.15, 0.498],
      [-0.34, 0.36, 0.16, 0.51],
      [0.31, 0.27, 0.21, 0.39],
    ],
    [slate, ink, gunmetal],
  )
  hull(
    0,
    [
      [-1.59, 0.079, 0.207, 0.221],
      [-0.81, 0.304, 0.25, 0.53],
      [-0.38, 0.321, 0.28, 0.55],
      [0.22, 0.273, 0.31, 0.395],
    ],
    [0x1aa9d5, 0x055079, 0x00304f, 0x101f39],
  )
  face(
    0x9be8fb,
    [-0.152, 0.536, -0.734],
    [0.168, 0.547, -0.505],
    [0.17, 0.549, -0.461],
    [-0.13, 0.541, -0.635],
  )
  hull(
    0,
    [
      [-0.29, 0.315, 0.28, 0.548],
      [0.18, 0.347, 0.23, 0.47],
      [0.71, 0.29, 0.2, 0.35],
      [1.16, 0.15, 0.08, 0.17],
    ],
    [vermilion, crimson, ink],
  )
  hull(
    0,
    [
      [-0.2, 0.198, 0.387, 0.565],
      [0.08, 0.21, 0.363, 0.535],
      [0.75, 0.12, 0.261, 0.38],
      [1.2, 0.065, 0.1, 0.19],
    ],
    [ivory, pearl, gunmetal],
  )
  hull(
    0,
    [
      [0.29, 0.096, 0.42, 0.5],
      [0.8, 0.08, 0.29, 0.39],
      [1.325, 0.04, 0.092, 0.165],
    ],
    [ink, slate, gunmetal],
  )
  face(plasma, [-0.028, 0.48, 0.42], [0.028, 0.48, 0.42], [0.021, 0.381, 0.865], [-0.021, 0.381, 0.865])
  face(plasma, [-0.115, -0.045, 1.333], [0.115, -0.045, 1.333], [0.085, 0.01, 1.333], [-0.085, 0.01, 1.333])

  for (const s of [-1, 1]) {
    const point = (x, y, z) => [x * s, y, z]
    const panel = (paint, ...points) => face(paint, ...points.map((p) => point(...p)))

    // Swept foils. x, leading edge, trailing edge, top, thickness, paint.
    const wing = [
      [0.38, -1.16, 0.99, 0.09, 0.19, pearl],
      [1.07, -0.58, 0.94, 0.08, 0.165, ivory],
      [1.72, 0.117, 0.97, 0.085, 0.122, ivory],
      [1.95, 0.36, 1.22, 0.113, 0.109, pearl],
      [2.45, 0.88, 1.28, 0.165, 0.084, vermilion],
      [2.59, 1.025, 1.24, 0.21, 0.066, crimson],
    ]
    let last
    for (const [x, front, back, y, h, paint] of wing) {
      const section = [
        [x, y - h * 0.48, front],
        [x, y, front + 0.065],
        [x, y, back - 0.075],
        [x, y - h * 0.26, back],
        [x, y - h, back - 0.08],
        [x, y - h, front + 0.072],
      ]
      if (last) {
        const colors = [silver, paint, slate, ink, gunmetal, slate]
        for (let i = 0; i < 6; i++)
          panel(colors[i], last[i], section[i], section[(i + 1) % 6], last[(i + 1) % 6])
      }
      last = section
    }
    panel(crimson, ...last)
    panel(
      vermilion,
      [1.135, 0.083, -0.44],
      [1.412, 0.086, -0.147],
      [1.72, 0.088, 0.347],
      [1.72, 0.088, 0.654],
    )
    panel(vermilion, [1.72, 0.088, 0.347], [1.86, 0.105, 0.565], [1.81, 0.099, 0.819], [1.72, 0.088, 0.654])
    panel(amber, [1.47, 0.087, -0.078], [1.55, 0.087, 0.005], [1.71, 0.088, 0.273])
    panel(ink, [1.06, 0.084, 0.69], [1.54, 0.086, 0.734], [1.679, 0.087, 0.858], [1.06, 0.084, 0.861])
    for (let j = 0; j < 5; j++) {
      const x = 1.114 + j * 0.085
      panel(
        slate,
        [x, 0.087, 0.719],
        [x + 0.046, 0.087, 0.724],
        [x + 0.092, 0.087, 0.836],
        [x + 0.038, 0.087, 0.836],
      )
    }
    panel(ivory, [2.067, 0.128, 0.554], [2.127, 0.135, 0.615], [2.203, 0.143, 1.17], [2.101, 0.132, 1.147])
    panel(amber, [2.21, 0.143, 0.697], [2.246, 0.147, 0.733], [2.343, 0.16, 1.19], [2.3, 0.154, 1.185])
    panel(plasma, [2.413, 0.137, 1.28], [2.575, 0.186, 1.251], [2.575, 0.155, 1.25], [2.413, 0.109, 1.279])

    // Engine cowls, ceramic shrouds and segmented thrust collars.
    const cx = s * 0.68
    hull(
      cx,
      [
        [-1.07, 0.179, -0.176, 0.092],
        [-0.67, 0.3, -0.237, 0.197],
        [0.29, 0.375, -0.35, 0.315],
        [0.94, 0.37, -0.354, 0.315],
        [1.32, 0.3, -0.298, 0.285],
      ],
      [slate, gunmetal, ink],
    )
    hull(
      cx,
      [
        [-1.32, 0.046, -0.035, 0.016],
        [-0.73, 0.264, -0.086, 0.212],
        [0.19, 0.37, -0.172, 0.342],
        [0.57, 0.371, -0.143, 0.341],
      ],
      [ivory, pearl, vermilion, ink],
    )
    hull(
      cx,
      [
        [0.607, 0.377, -0.162, 0.334],
        [0.893, 0.383, -0.185, 0.334],
        [1.253, 0.325, -0.139, 0.295],
      ],
      [vermilion, orange, crimson, gunmetal],
    )
    hull(
      cx,
      [
        [1.17, 0.304, -0.303, 0.292],
        [1.35, 0.316, -0.318, 0.3],
        [1.415, 0.286, -0.289, 0.276],
      ],
      [slate, silver, gunmetal, ink],
    )
    hull(
      cx,
      [
        [1.361, 0.3, -0.296, 0.29],
        [1.386, 0.299, -0.296, 0.29],
      ],
      [plasma],
    )
    hull(
      cx,
      [
        [1.39, 0.29, -0.289, 0.28],
        [1.48, 0.265, -0.265, 0.265],
      ],
      [gunmetal, ink],
    )
    hull(
      cx,
      [
        [1.475, 0.231, -0.229, 0.229],
        [1.49, 0.229, -0.229, 0.229],
      ],
      [plasma],
    )
    hull(
      cx,
      [
        [1.485, 0.182, -0.18, 0.18],
        [1.5, 0.18, -0.18, 0.18],
      ],
      [whiteLight],
    )
    panel(ink, [0.54, 0.297, -0.18], [0.8, 0.297, -0.18], [0.836, 0.345, 0.15], [0.513, 0.345, 0.15])
    for (let j = 0; j < 4; j++) {
      const z = -0.142 + j * 0.075,
        y = 0.309 + j * 0.0105
      panel(slate, [0.553, y, z], [0.786, y, z], [0.79, y + 0.006, z + 0.039], [0.547, y + 0.006, z + 0.039])
    }

    // Squadron chevrons.
    for (const z of [0.632, 0.738]) {
      panel(
        ivory,
        [0.535, 0.338, z],
        [0.68, 0.338, z + 0.06],
        [0.68, 0.338, z + 0.112],
        [0.535, 0.338, z + 0.052],
      )
      panel(
        ivory,
        [0.825, 0.338, z],
        [0.68, 0.338, z + 0.06],
        [0.68, 0.338, z + 0.112],
        [0.825, 0.338, z + 0.052],
      )
    }
    panel(ink, [0.505, 0.32, 1.054], [0.85, 0.32, 1.054], [0.845, 0.307, 1.172], [0.519, 0.307, 1.172])
    panel(amber, [0.553, 0.319, 1.085], [0.81, 0.319, 1.085], [0.81, 0.312, 1.144], [0.553, 0.312, 1.144])

    // Canted stabilisers, with a sunburst painted into the outer blade.
    function fin(x, y, z) {
      return [x + s * (0.71 + 0.47 * y), y, z]
    }
    const silhouette = [
      [0.21, 0.032],
      [0.981, 1.15],
      [1.005, 1.387],
      [0.242, 1.228],
    ]
    const sides = [-0.027, 0.027].map((offset) => silhouette.map(([y, z]) => fin(offset, y, z)))
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face([pearl, orange, ink, ink][i], sides[0][i], sides[0][j], sides[1][j], sides[1][i])
    }
    for (const side of [-1, 1]) {
      const decal = (paint, ...path) =>
        face(paint, ...path.map(([y, z]) => fin(side * (paint === ink ? 0.031 : 0.029), y, z)))
      face(vermilion, ...sides[side === 1 ? 1 : 0])
      decal(ivory, [0.255, 0.11], [0.58, 0.58], [0.53, 1.286], [0.255, 1.23])
      decal(ink, [0.268, 0.13], [0.435, 0.393], [0.389, 1.25], [0.27, 1.23])
      decal(amber, [0.632, 0.654], [0.679, 0.726], [0.63, 1.307], [0.574, 1.291])
      decal(ivory, [0.831, 0.94], [0.98, 1.155], [1.003, 1.385], [0.95, 1.373])
    }
  }

  for (const buffer of [shell, lights]) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(buffer.xyz, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(buffer.rgb, 3))
    geometry.computeVertexNormals()
    const params = { side: THREE.DoubleSide, vertexColors: true }
    const material =
      buffer === shell
        ? new THREE.MeshPhongMaterial({ ...params, shininess: 22, specular: 0x242635 })
        : new THREE.MeshBasicMaterial(params)
    group.add(new THREE.Mesh(geometry, material))
  }
}

// Each jet projects a tapered light field along its own thrust axis. Sharing
// a pair of quads lets the exhaust, glow and star flare cost one draw call.
function exhaust(group) {
  const geometry = new THREE.BufferGeometry()
  const anchors = [],
    corners = []
  for (const side of [-1, 1]) {
    for (const [x, y] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      anchors.push(side * 0.68, 0, 1.5)
      corners.push(x, y)
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(anchors, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(corners, 2))
  const uniforms = { time: { value: 0 }, boost: { value: 0 }, bank: { value: 0 } }
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float boost, time, bank;
      varying vec2 vLocal, vOffset;
      varying float vSpan;
      void main(){
        float side = sign(position.x);
        float pulse = .06*sin(35.*time + side) + .035*sin(57.*time);
        float plume = 1.22 + boost*1.34 + pulse + bank*side*.18;
        vec4 start = modelViewMatrix*vec4(position,1.);
        vec4 tip = modelViewMatrix*vec4(position + vec3(0.,0.,plume),1.);
        float scale = max(.0001,length(modelViewMatrix[0].xyz));
        vec2 delta = (tip.xy * (start.z / min(-.05,tip.z)) - start.xy) / scale;
        float span = length(delta);
        vSpan = clamp(span,.0001,5.);
        vec2 axis = span < .0001 ? vec2(0.,-1.) : delta/span;
        vec2 normal = vec2(axis.y,-axis.x);
        vLocal = vec2(uv.x,mix(-.91,max(.91,vSpan),uv.y));
        vOffset = normal*vLocal.x + axis*vLocal.y;
        start.xy += scale*vOffset;
        // Move the halo toward the viewer without shifting its projected centre.
        start.xyz *= 1. + .16*scale/min(-.2*scale,start.z);
        gl_Position = projectionMatrix * start;
      }`,
    fragmentShader: `
      uniform float boost;
      varying float vSpan;
      varying vec2 vLocal, vOffset;
      void main(){
        float radius = length(vLocal);
        float s = clamp(vLocal.y / vSpan,0.,1.);
        float fade = 1.-s;
        float width = (.24+.035*boost)*pow(fade,.66) + .005;
        float r = length(vec2(vLocal.x,min(vLocal.y,0.))) / width;
        float jet = exp(-r*r*1.32) * (1.-smoothstep(.2,1.,s));
        float shine = exp(-radius*5.);
        float flare = exp(-abs(vOffset.x)*3.-abs(vOffset.y)*46.);
        float halo = (shine + .45*flare)*(1.-smoothstep(.48,.9,radius));
        float brightness = jet + halo;
        vec3 cyan = vec3(.005,.82,1.);
        vec3 core = mix(cyan,vec3(1.),smoothstep(.43,1.1,brightness));
        float opacity = 1.-exp(-2.45*brightness);
        gl_FragColor = vec4(core,opacity);
        #include <colorspace_fragment>
      }`,
  })
  const jets = new THREE.Mesh(geometry, material)
  jets.frustumCulled = false
  group.add(jets)
  return uniforms
}

export function createFighter() {
  const group = new THREE.Group()
  airframe(group)
  const { time, boost, bank } = exhaust(group)
  return {
    group,
    update(timeSeconds, boost01 = 0, rollRadians = 0) {
      time.value = timeSeconds
      boost.value = boost01
      bank.value = Math.sin(rollRadians)
    },
  }
}
