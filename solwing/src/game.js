// All positions are relative to the player's flight plane (z=0). A fixed step
// keeps ring crossings, dodge windows and incoming shots independent of FPS.
export const LIMIT = { x: 11.5, y: 5.45 }
export const STEP = 1 / 90
export const BOSS_AT = 95
export const ROLL_COOLDOWN = 1.55
export const BURST_LENGTH = 5
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const approach = (x, y, rate, dt) => x + (y - x) * (1 - Math.exp(-dt * rate))
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const phases = [
  // arrival time, x, height. Short runs lead the pilot toward the next wave.
  [4, 0, 0],
  [5.8, -4, 1],
  [7.6, -8, 3],
  [10, -5, 0],
  [13, 1, -2],
  [14.8, 5, -2],
  [16.6, 9, 0],
  [20, 6, 3.5],
  [23, 0, 0],
  [25, -6, -3],
  [27, -9, -2],
  [31, -4, 1],
  [33, 2, 3.5],
  [35, 8, 2],
  [38, 5, -1],
  [41, 1, -3.5],
  [43, -4, -3],
  [45, -9, 0],
  [48, -6, 3],
  [50, 0, 4],
  [52, 6, 2],
  [55, 9, -2],
  [58, 4, -3],
  [60, -3, 0],
  [62, -8, 3.5],
  [65, -6, 1],
  [67, -3, -3],
  [70, 3, -4],
  [72, 9, -1],
  [74, 7, 3],
  [77, 2, 4],
  [80, -5, 1],
  [82, -9, -2],
  [84, -5, -3],
  [87, 1, 0],
  [89, 7, 3],
  [91, 4, 1],
  [93, 0, 0],
]
const formations = [
  // entrance, flight leader x/y, number of escorts, armored leader
  [6, -6, 2, 0],
  [11, 3, -2, 1],
  [17, 7, 3, 2],
  [22, -6, -2, 1, true],
  [28, -3, 2, 2],
  [33, 7, 1, 1, true],
  [39, -2, -3, 2],
  [45, -6, 2, 2, true],
  [51, 6, 1, 2, true],
  [56, 4, -3, 2],
  [61, -7, 3, 2, true],
  [66, -3, -2, 2, true],
  [71, 7, 2, 2],
  [76, 2, 3, 2, true],
  [81, -6, -2, 2, true],
  [86, 5, 2, 2, true],
]
const walls = [
  [18, 0],
  [29, 2],
  [36, -1],
  [47, -2],
  [54, 1.5],
  [64, -1],
  [69, 1],
  [75, -2],
  [83, 1],
  [90, -1.5],
]

export function newGame(expert = false) {
  return {
    expert,
    time: 0,
    travel: 0,
    dusk: 0,
    stage: 0,
    score: 0,
    chain: 0,
    maxChain: 0,
    kills: 0,
    rings: 0,
    perfect: 0,
    player: { x: 0, y: 0, bank: 0, pitch: 0, roll: 0, dir: 1, cool: 0, spin: 0, hurt: 0, hp: 100 },
    burst: 0,
    energy: 0,
    flash: 0,
    shake: 0,
    fire: 0,
    boss: null,
    end: null,
    targets: [],
    gates: [],
    bolts: [],
    shots: [],
    beams: [],
    events: [],
    lock: null,
    announcement: null,
    notice: null,
    gateIndex: 0,
    wallIndex: 0,
    waveIndex: 0,
  }
}
function event(g, name, obj = {}) {
  g.events.push({ name, x: obj.x || 0, y: obj.y || 0, z: obj.z || 0 })
}
function notice(g, text, life = 1.05) {
  g.notice = { text, until: g.time + life }
}
function announce(g, code, text) {
  g.announcement = { code, text, until: g.time + 2.6 }
}
function earn(g, base, energy) {
  g.chain++
  g.maxChain = Math.max(g.maxChain, g.chain)
  g.score += base * Math.min(5, 1 + Math.floor(g.chain / 5))
  if (!g.burst) g.energy = Math.min(100, g.energy + energy)
}
function foe(g, type, x, y, offset) {
  const max = (g.expert ? { scout: 7, guard: 16, boss: 215 } : { scout: 5, guard: 12, boss: 168 })[type]
  const obj = {
    type,
    x,
    y,
    z: -125,
    x0: x,
    y0: y,
    age: -offset,
    hp: max,
    max,
    hit: 0,
    charge: 0,
    fire: type === 'boss' ? 3.6 : 2.85 + offset,
    round: 0,
    tilt: 0,
  }
  g.targets.push(obj)
  return obj
}
function wave(g, [, x, y, count, armor]) {
  if (g.expert) {
    x = -x
    count = Math.max(count, 2)
    if (g.waveIndex % 2 === 0) armor = true
  }
  foe(g, armor ? 'guard' : 'scout', x, y, 0)
  const sign = x > 0 ? -1 : 1
  for (let i = 1; i <= count; i++) {
    foe(g, 'scout', x + sign * 5.2 * i, y + (y < 0 ? 1 : -1) * (i === 1 ? 3.6 : 1), i * 0.38)
  }
}
function gate(g, x, y, z) {
  g.gates.push({ x, y, z, taken: false })
}
function beam(g, y) {
  g.beams.push({ x: 0, y, z: -102 })
  event(g, 'warning')
}
function bossStage(g) {
  g.stage = 2
  g.boss = foe(g, 'boss', 0, 1, 0)
  g.player.hp = Math.min(100, g.player.hp + 30)
  g.bolts = []
  g.beams = []
  announce(g, 'FINAL  /  SERAPH', '空中要塞 セラフ')
  event(g, 'warning')
}
function course(g, dt) {
  if (g.time === 0) {
    if (g.expert) announce(g, '01  /  MOONRISE', '月影の群島')
    else announce(g, '01  /  AZURE ISLES', '碧空の群島')
  }
  g.time += dt
  const t = g.time
  g.travel += dt * 32
  g.dusk = clamp((t - 40) / 12, 0, 1) * (1 - 0.64 * clamp((t - 89) / 9, 0, 1))
  if (t >= 46 && g.stage === 0) {
    g.stage = 1
    if (g.expert) announce(g, '02  /  ECLIPSE', '蝕の海峡')
    else announce(g, '02  /  EMBER TIDE', '夕凪の海峡')
  }
  if (t >= BOSS_AT && g.stage === 1) bossStage(g)
  if (g.gateIndex < phases.length && t + 3.8 >= phases[g.gateIndex][0]) {
    const [at, x, y] = phases[g.gateIndex++]
    gate(g, g.expert ? -x : x, y, (t - at) * 32)
  }
  if (g.waveIndex < formations.length && t >= formations[g.waveIndex][0]) wave(g, formations[g.waveIndex++])
  if (g.wallIndex < walls.length && t >= walls[g.wallIndex][0] - 3.18) beam(g, walls[g.wallIndex++][1])
}
function hurt(g, source, damage) {
  const p = g.player
  if (p.hurt > 0 || g.burst > 0) return
  if (p.spin > 0) {
    if (p.spin > 0.25 && !p.perfect) {
      p.perfect = true
      g.perfect++
      earn(g, 600, 28)
      notice(g, 'PERFECT DODGE')
      event(g, 'pickup', source)
    }
    return
  }
  p.hp = Math.max(0, p.hp - damage)
  p.hurt = 1.35
  g.shake = 0.56
  g.flash = 0.46
  g.chain = 0
  event(g, 'hurt', p)
  if (!p.hp) g.end = 'loss'
}
function move(g, input, dt) {
  const p = g.player
  p.cool = Math.max(0, p.cool - dt)
  p.hurt = Math.max(0, p.hurt - dt)
  p.spin = Math.max(0, p.spin - dt)
  g.burst = Math.max(0, g.burst - dt)
  g.shake = Math.max(0, g.shake - dt * 1.55)
  g.flash = Math.max(0, g.flash - dt * 1.6)
  let vx = input.dx || 0,
    vy = input.dy || 0
  if (input.target) {
    vx = clamp((input.target.x - p.x) * 0.46, -1, 1)
    vy = clamp((input.target.y - p.y) * 0.57, -1, 1)
  }
  if (input.roll && !p.cool) {
    p.spin = 0.64
    p.cool = ROLL_COOLDOWN
    p.perfect = false
    p.dir = vx < 0 ? 1 : -1
    event(g, 'roll', p)
  }
  if (input.boost && g.energy >= 100 && !g.burst) {
    g.burst = BURST_LENGTH
    g.fire = 0
    g.energy = 0
    g.bolts = []
    g.beams = []
    g.shake = 0.24
    notice(g, 'SOL BURST', 1.5)
    event(g, 'boost', p)
  }
  const speed = p.spin ? 1.27 : 1
  const x = clamp(p.x + vx * dt * 17 * speed, -LIMIT.x, LIMIT.x)
  const y = clamp(p.y + vy * dt * 12 * speed, -LIMIT.y, LIMIT.y)
  p.bank = approach(p.bank, (-(x - p.x) / dt) * 0.033, 8, dt)
  p.pitch = approach(p.pitch, ((y - p.y) / dt) * 0.018, 8, dt)
  const u = 1 - p.spin / 0.64
  p.roll = p.spin ? p.dir * Math.PI * 2 * u * u * (3 - 2 * u) : 0
  p.x = x
  p.y = y
}
function attack(g, e) {
  const b = e.type === 'boss',
    guard = e.type === 'guard'
  const low = b && e.hp <= e.max * 0.5
  e.round++
  const size = b ? (low ? 3 : 2) : guard ? 1 : 0
  const life = (b ? 1.55 : 1.9) * (g.expert ? 0.74 : 1)
  if (!g.burst) {
    for (let i = -size; i <= size; i++) {
      const dx = g.player.x - e.x + i * 2.9
      const dy = g.player.y - e.y + (e.round % 2 === 0 ? -1 : 1) * i * 1.34
      g.bolts.push({ x: e.x, y: e.y, z: e.z, dx: dx / life, dy: dy / life, dz: -e.z / life })
    }
    event(g, 'enemyShot', e)
  }
  e.fire = (b ? (low ? 1.95 : 2.45) : 3.05) * (g.expert ? 0.74 : 1)
  if (b) {
    if (e.round % 3 === 1) gate(g, -Math.sign(e.x || 1) * 6, Math.sin(e.age) * 3, -105)
    if ((e.round % 3 === 2 || (g.expert && low && e.round % 3 === 0)) && !g.burst) beam(g, g.player.y)
  }
}
function enemies(g, dt) {
  const p = g.player
  let best = Infinity
  g.lock = null
  for (const e of g.targets) {
    const boss = e.type === 'boss'
    e.age += dt
    if (e.age < 0) continue
    const t = e.age * (boss && g.expert ? 1.26 : 1)
    const out = boss ? 0 : Math.max(t - 6.4, 0)
    e.z = (boss ? -35 : -21) - 107 * Math.exp(-t * 1.85) + Math.sin(t * 2) * 2 + out * out * 17
    const last = e.x
    e.x = e.x0 + (boss ? 8.1 : 1.75) * Math.sin(t * (boss ? 0.68 : 1.31)) + Math.sign(e.x0 || 1) * out * 5
    e.y = e.y0 + (boss ? 3.1 : 1.15) * Math.sin(t * (boss ? 1.2 : 1.73))
    e.tilt = clamp(((last - e.x) / dt) * 0.057, -0.32, 0.32)
    e.hit = Math.max(0, e.hit - dt * 8)
    e.fire -= dt
    e.charge = clamp(1 - e.fire, 0, 1)
    if (e.fire <= 0 && !out) attack(g, e)
    const d = distance(e, p)
    if (e.z > -67 && e.z < -6 && d < best && (g.burst || d < (boss ? 5.55 : 4.35))) {
      g.lock = e
      best = d
    }
  }
  g.fire -= dt
  if (g.lock && g.fire <= 0) {
    const volley = g.burst ? g.targets.filter((e) => e.z > -67 && e.z < -6) : [g.lock]
    for (const target of volley) {
      g.shots.push({ x: p.x, y: p.y, z: -1.6, target, life: (-target.z - 1.6) / 139, power: g.burst ? 2 : 1 })
    }
    g.fire = g.burst ? 0.092 : 0.134
    event(g, 'shot', p)
  }
  for (const s of g.shots) {
    const e = s.target
    const k = Math.min(1, dt / s.life)
    s.life -= dt
    for (const axis of ['x', 'y', 'z']) s[axis] += (e[axis] - s[axis]) * k
    if (s.life > 0 || e.hp <= 0) continue
    if (e === g.boss && e.hp > e.max / 2 && e.hp - s.power <= e.max / 2) {
      event(g, 'warning')
      notice(g, 'SERAPH  /  PHASE  02', 2)
    }
    e.hp -= s.power
    e.hit = 1
    if (e.hp <= 0) {
      g.kills++
      const boss = e === g.boss
      earn(g, boss ? 5000 : e.type === 'guard' ? 550 : 250, 8)
      event(g, boss ? 'bossDown' : 'explode', e)
      g.shake = boss ? 0.55 : 0.12
      g.lock = null
      if (boss) {
        g.score += p.hp * 50
        g.end = 'win'
        g.beams = []
        g.bolts = []
      }
    } else event(g, 'hit', e)
  }
  g.shots = g.shots.filter((s) => s.life > 0 && s.target.hp > 0)
  g.targets = g.targets.filter((e) => e.hp > 0 && e.z < 5)
}
function crossings(g, dt) {
  const p = g.player
  for (const a of g.gates) {
    a.z += dt * 32
    if (a.z < 0 || a.taken || a.z > dt * 32 + 0.001 || distance(a, p) > 3.36) continue
    a.taken = true
    g.rings++
    earn(g, 150, 22)
    if (g.rings % 4 === 0 && p.hp < 100) {
      p.hp = Math.min(100, p.hp + 10)
      event(g, 'pickup', a)
      notice(g, 'REPAIR  +10')
    } else if (g.notice?.until < g.time || !g.notice)
      notice(g, `GATE  +${150 * Math.min(5, 1 + Math.floor(g.chain / 5))}`, 0.72)
    event(g, 'gate', a)
  }
  for (const a of g.beams) {
    a.z += 32 * dt
    if (a.z >= 0 && a.z < 32 * dt && Math.abs(a.y - p.y) < 1.14) hurt(g, a, 20)
  }
  for (const a of g.bolts) {
    a.x += a.dx * dt
    a.y += a.dy * dt
    a.z += a.dz * dt
    if (a.z >= 0 && a.z < a.dz * dt && distance(a, p) < 1.44) hurt(g, a, 10)
  }
  g.gates = g.gates.filter((a) => a.z < 6)
  g.beams = g.beams.filter((a) => a.z < 6)
  g.bolts = g.bolts.filter((a) => a.z < 5)
}
export function step(g, input = {}, dt = STEP) {
  if (g.end) return
  course(g, dt)
  move(g, input, dt)
  enemies(g, dt)
  crossings(g, dt)
}
