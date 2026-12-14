import { describe, expect, test } from 'bun:test'
import { BOSS_AT, BURST_LENGTH, LIMIT, newGame, ROLL_COOLDOWN, STEP, step } from '../src/game.js'

function advance(game, seconds, input) {
  const ticks = Math.round(seconds / STEP)
  for (let i = 0; i < ticks; i++) step(game, input)
}

const events = (game, name) => game.events.filter((e) => e.name === name)
// These hazards cross the flight plane halfway through the next tick.
const beam = () => ({ x: 0, y: 0, z: -16 * STEP })
const bolt = () => ({ ...beam(), dx: 0, dy: 0, dz: 32 })

describe('flight and gates', () => {
  test('directional and pointer steering respect the same flight boundaries', () => {
    const g = newGame()
    advance(g, 1, { dx: 1, dy: -1 })
    expect(g.player.x).toBe(LIMIT.x)
    expect(g.player.y).toBe(-LIMIT.y)
    advance(g, 2, { target: { x: -50, y: 50 } })
    expect(g.player.x).toBe(-LIMIT.x)
    expect(g.player.y).toBe(LIMIT.y)
  })

  test('the first gate scores once at four seconds and can be missed', () => {
    const g = newGame()
    advance(g, 4 - 2 * STEP)
    expect(g.rings).toBe(0)
    advance(g, 4 * STEP)
    expect(g.rings).toBe(1)
    advance(g, 0.5)
    expect(events(g, 'gate')).toHaveLength(1)
    expect(g.score).toBe(150)
    expect(g.energy).toBe(22)

    const miss = newGame()
    advance(miss, 4.5, { dx: 1 })
    expect(miss.score).toBe(0)
    expect(miss.rings).toBe(0)
  })

  test('every fourth ring repairs the hull and the fifth chain step doubles points', () => {
    const g = newGame()
    g.player.hp = 80
    for (let i = 0; i < 5; i++) {
      g.gates.push(beam())
      step(g)
      expect(g.player.hp).toBe(i < 3 ? 80 : 90)
    }
    expect(g.score).toBe(4 * 150 + 300)
    expect(g.energy).toBe(100)
    expect(g.maxChain).toBe(5)
  })
})

describe('defense', () => {
  test('damage breaks a chain, briefly prevents repeat hits, then wears off', () => {
    const g = newGame()
    g.chain = 3
    g.bolts.push(bolt(), bolt())
    step(g)
    expect(g.player.hp).toBe(90)
    expect(g.chain).toBe(0)
    g.beams.push(beam())
    step(g)
    expect(g.player.hp).toBe(90)
    advance(g, 1.5)
    g.beams.push(beam())
    step(g)
    expect(g.player.hp).toBe(70)
    expect(events(g, 'hurt')).toHaveLength(2)
  })

  test('a last-moment roll earns one perfect dodge even against simultaneous threats', () => {
    const g = newGame()
    g.beams.push(beam())
    g.bolts.push(bolt())
    step(g, { roll: true })
    expect(g.player.hp).toBe(100)
    expect(g.perfect).toBe(1)
    expect(g.score).toBe(600)
    expect(g.energy).toBe(28)
  })

  test('early rolls still protect but do not score, and cannot restart during cooldown', () => {
    const g = newGame()
    step(g, { roll: true })
    advance(g, 0.5)
    g.bolts.push(bolt())
    step(g)
    expect(g.player.hp).toBe(100)
    expect(g.perfect).toBe(0)
    advance(g, ROLL_COOLDOWN - 0.6)
    step(g, { roll: true })
    expect(g.player.spin).toBe(0)
    advance(g, 0.15)
    step(g, { roll: true })
    expect(events(g, 'roll')).toHaveLength(2)
  })
})

describe('combat', () => {
  test('approaching a moving scout locks on, launches shots, and kills only on impact', () => {
    const g = newGame()
    advance(g, 6.6)
    const scout = g.targets[0]
    expect(g.lock).toBeNull()
    const input = { target: { x: -5, y: 2 } }
    advance(g, 0.2, input)
    expect(g.lock).toBe(scout)
    expect(g.shots[0].target).toBe(scout)
    expect(scout.hp).toBe(scout.max)
    advance(g, 1, input)
    expect(events(g, 'explode')).toHaveLength(1)
    expect(g.kills).toBe(1)
    expect(g.targets).toHaveLength(0)
    expect(g.shots).toHaveLength(0)
    expect(g.lock).toBeNull()
  })

  test('a full burst clears danger, shoots beyond normal lock range, and expires', () => {
    const g = newGame()
    advance(g, 6.6)
    g.energy = 99
    step(g, { boost: true })
    expect(g.burst).toBe(0)
    g.bolts.push(bolt())
    g.beams.push(beam())
    g.energy = 100
    step(g, { boost: true })
    expect(g.burst).toBe(BURST_LENGTH)
    expect(g.energy).toBe(0)
    expect(g.bolts).toHaveLength(0)
    expect(g.beams).toHaveLength(0)
    expect(g.shots[0].power).toBe(2)
    g.beams.push(beam())
    advance(g, 1)
    expect(g.kills).toBe(1)
    expect(g.player.hp).toBe(100)
    expect(g.energy).toBe(0)
    advance(g, BURST_LENGTH - 1 + STEP)
    expect(g.burst).toBe(0)
    g.bolts.push(bolt())
    step(g)
    expect(g.player.hp).toBe(90)
  })
})

// A player following visible gates, then the boss, chooses a new aim point
// twice a second. Hold that snapshot between decisions, without tracking by reference.
function flyCourse(expert = false) {
  const g = newGame(expert)
  const stages = new Set()
  const interval = Math.round(0.5 / STEP)
  for (let i = 0; i < (BOSS_AT + 90) / STEP && !g.end; i += interval) {
    stages.add(g.stage)
    const aim = g.boss ?? g.gates.find((a) => a.z < 0)
    const target = aim && { x: aim.x, y: aim.y }
    step(g, { target, boost: g.energy === 100 })
    advance(g, (interval - 1) * STEP, { target })
  }
  expect([...stages]).toEqual([0, 1, 2])
  return g
}

describe('campaign', () => {
  test('idle flight loses before the boss and game over freezes the simulation', () => {
    const g = newGame()
    advance(g, BOSS_AT)
    expect(g.end).toBe('loss')
    expect(g.player.hp).toBe(0)
    const ended = structuredClone(g)
    step(g, { roll: true, boost: true, dx: 1 })
    expect(g).toEqual(ended)
  })

  test('a repeatable run wins by defeating the boss, with fresh state after restart', () => {
    const g = flyCourse()
    expect(g.end).toBe('win')
    expect(g.boss.hp).toBeLessThanOrEqual(0)
    expect(g.player.hp).toBeGreaterThan(0)
    expect(events(g, 'bossDown')).toHaveLength(1)
    expect(g.beams).toHaveLength(0)
    expect(g.bolts).toHaveLength(0)
    const replay = flyCourse()
    expect(replay.player).not.toBe(g.player)
    expect(replay.end).toBe('win')
    expect(replay.score).toBe(g.score)
    expect(replay.time).toBe(g.time)
  })
})

describe('expert', () => {
  test('mirrored approach and a burst volley hit all three ships independently', () => {
    const g = newGame(true)
    advance(g, 5)
    expect(g.gates[0].x).toBe(4)
    advance(g, 2.4)
    expect(g.targets).toHaveLength(3)
    g.energy = 100
    step(g, { boost: true })
    expect(new Set(g.shots.map((s) => s.target)).size).toBe(3)
    advance(g, 1)
    expect(g.kills).toBe(3)
  })
  test('the longer boss encounter is winnable', () => {
    const expert = flyCourse(true)
    expect(expert.end).toBe('win')
    expect(expert.boss.max).toBeGreaterThan(168)
    expect(expert.player.hp).toBeGreaterThan(0)
  })
})
