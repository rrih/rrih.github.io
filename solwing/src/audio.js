// Solwing | "Above the Tide". One tick is a sixteenth note at 154 BPM.
// Voicings are MIDI notes, bass first. The last four bars resolve differently
// on the return flight. The boss takes the same hook into B harmonic minor.
const tick = 60 / 154 / 4
const pitch = (n) => 440 * 2 ** ((n - 69) / 12)
const chords = {
  G: [31, 55, 59, 62, 66],
  F: [30, 54, 57, 62, 64], // D/F#
  A: [33, 52, 57, 61, 64],
  S: [33, 52, 57, 62, 64], // Asus4
  B: [35, 54, 57, 59, 62], // Bm7
  E: [40, 52, 55, 59, 62], // Em7
  D: [38, 54, 57, 62, 66],
  X: [30, 54, 58, 61, 64], // F#7
}
const flight = 'GFABGBSA' + 'EGBAEGDA' + 'GABDGABB' + 'GABDGASA'
const boss = 'BBGXEBGX' + 'BAGXEBGX' + 'GABDGABX' + 'BAGXEBGX'
// [onset, pitch, length] in ticks. Rests let the dotted-eighth echo answer.
const hook = [
  [
    [0, 74, 5],
    [6, 78, 3],
    [10, 81, 4],
    [14, 78, 2],
  ],
  [
    [0, 76, 7],
    [9, 74, 3],
    [12, 73, 3],
  ],
  [
    [0, 71, 5],
    [6, 74, 2],
    [9, 78, 3],
    [12, 76, 2],
    [14, 74, 2],
  ],
  [
    [0, 69, 8],
    [11, 71, 2],
    [14, 73, 2],
  ],
  [
    [0, 74, 5],
    [6, 78, 3],
    [10, 81, 4],
    [14, 83, 2],
  ],
  [
    [0, 81, 6],
    [7, 76, 2],
    [10, 78, 3],
    [14, 76, 2],
  ],
  [
    [0, 74, 7],
    [8, 73, 3],
    [12, 71, 3],
  ],
  [
    [0, 66, 7],
    [10, 69, 2],
    [12, 71, 2],
    [14, 73, 2],
  ],
]
const ascent = [
  [
    [0, 71, 6],
    [8, 69, 3],
    [12, 66, 3],
  ],
  [
    [0, 69, 9],
    [10, 66, 2],
    [12, 69, 3],
  ],
  [
    [0, 73, 6],
    [7, 76, 3],
    [11, 74, 2],
    [14, 73, 2],
  ],
  [
    [0, 71, 10],
    [12, 66, 3],
  ],
  [
    [0, 67, 8],
    [9, 69, 3],
    [12, 71, 4],
  ],
  [
    [0, 74, 6],
    [7, 73, 2],
    [10, 71, 5],
  ],
  [
    [0, 69, 6],
    [8, 71, 5],
  ],
  [
    [0, 73, 9],
    [12, 69, 2],
    [14, 73, 2],
  ],
]

export function createAudio() {
  let ctx, master, effects, music, echo, wind, breeze, fan, thrust, motor, noise
  let bass, pad, lead, bell
  let muted = false
  let mode = 'menu'
  let score = ''
  let lowHealth = false
  let timer, suspendTimer, next, step
  let side = 1
  const last = new Map()

  function gain(target, level) {
    const node = ctx.createGain()
    node.gain.value = level
    node.connect(target)
    return node
  }
  function stereo(target, pan) {
    if (!pan || !ctx.createStereoPanner) return target
    const node = ctx.createStereoPanner()
    node.pan.value = pan
    node.connect(target)
    return node
  }
  function wave(...harmonics) {
    return ctx.createPeriodicWave(new Float32Array(harmonics.length + 1), Float32Array.of(0, ...harmonics))
  }
  function init() {
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -12
    limiter.knee.value = 8
    limiter.ratio.value = 10
    limiter.attack.value = 0.002
    limiter.release.value = 0.16
    limiter.connect(ctx.destination)
    master = gain(limiter, 0)
    effects = gain(master, 0.85)
    bass = wave(1, 0.5, 0.24, 0.18, 0.12, 0.09, 0.08, 0.05)
    pad = wave(1, 0.42, 0.24, 0.18, 0.13, 0.07, 0.06, 0.04, 0.035)
    lead = wave(1, 0.36, 0.39, 0.15, 0.2, 0.08, 0.06, 0.04)
    bell = wave(1, 0.35, 0.07, 0.19, 0.02, 0.08)
    // A filtered stereo echo sits behind the plucked strings, lead and chimes.
    const delay = ctx.createDelay()
    delay.delayTime.value = 3 * tick
    echo = gain(delay, 0.32)
    const damping = ctx.createBiquadFilter()
    damping.frequency.value = 3200
    delay.connect(damping)
    damping.connect(stereo(master, -0.46))
    const bounce = ctx.createDelay()
    bounce.delayTime.value = 3 * tick
    damping.connect(gain(bounce, 0.58))
    bounce.connect(stereo(master, 0.46))
    bounce.connect(gain(delay, 0.26))

    noise = ctx.createBuffer(1, 2 * ctx.sampleRate, ctx.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    wind = gain(master, 0)
    fan = ctx.createBiquadFilter()
    fan.type = 'bandpass'
    fan.frequency.value = 400
    breeze = stereo(wind, -0.2)
    fan.connect(breeze)
    const air = ctx.createBufferSource()
    air.buffer = noise
    air.loop = true
    air.connect(fan)
    air.start()
    thrust = gain(master, 0)
    motor = ctx.createOscillator()
    motor.setPeriodicWave(bass)
    motor.frequency.value = 58
    motor.connect(thrust)
    motor.start()
  }

  // Both percussive and sustained voices end at a scheduled audio-clock time.
  function voice(out, t, source, level, length, hold = 0, attack = 0.003, pan = 0) {
    const node = gain(stereo(out, pan), 0)
    node.gain.setValueAtTime(0, t)
    node.gain.linearRampToValueAtTime(level, t + attack)
    if (hold > attack) node.gain.setValueAtTime(level, t + hold)
    node.gain.exponentialRampToValueAtTime(0.0001, t + length)
    source.connect(node)
    return node
  }
  function tone(out, t, kind, hz, level, length, hold, attack, pan) {
    const osc = ctx.createOscillator()
    if (typeof kind === 'string') osc.type = kind
    else osc.setPeriodicWave(kind)
    if (Array.isArray(hz)) {
      osc.frequency.setValueAtTime(hz[0], t)
      osc.frequency.exponentialRampToValueAtTime(hz[1], t + length)
    } else osc.frequency.value = hz
    const node = voice(out, t, osc, level, length, hold, attack, pan)
    osc.start(t)
    osc.stop(t + length)
    return node
  }
  function air(out, t, from, to, level, length, attack, pan) {
    const src = ctx.createBufferSource()
    src.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(from, t)
    filter.frequency.exponentialRampToValueAtTime(to, t + length)
    src.connect(filter)
    voice(out, t, filter, level, length, 0, attack, pan)
    src.start(t, Math.random() * (2 - length), length)
  }

  function drums(t, i, bar, heavy, build) {
    const fill = bar % 8 === 7
    const kicks = heavy ? [0, 3, 6, 10, 12] : bar % 2 ? [0, 6, 10, 15] : [0, 3, 10]
    if (kicks.includes(i)) {
      tone(music, t, 'sine', [148, 41], 0.39, 0.135, 0.044)
      tone(music, t, 'sine', [64, 42], 0.2, 0.31)
      air(music, t, 4600, 700, 0.16, 0.038)
    }
    const snare = heavy ? i === 8 : i % 8 === 4
    const roll = (build && i % (i < 8 ? 2 : 1) === 0) || (fill && i > 12)
    if (snare || roll || (i === 7 && bar % 2)) {
      const level = snare ? 1 : roll ? 0.18 + i / 24 : 0.18
      tone(music, t, 'triangle', [238, 144], 0.25 * level, 0.19)
      air(music, t, 3600, 1900, 0.4 * level, 0.29)
      air(music, t + 0.012, 5200, 2100, 0.22 * level, 0.22, 0.003, 0.4)
    }
    if (i % 2 === 0 || i % 8 === 7 || (heavy && i > 11)) {
      const open = i % 8 === 2
      air(music, t, 10800, 7100, open ? 0.094 : 0.053, open ? 0.26 : 0.075, 0.001, open ? -0.38 : 0.32)
    }
    if (!i && bar % 8 === 0) air(music, t, 8500, 2600, 0.19, 1.7, 0.012, -0.18)
    if (!i && fill) air(music, t, 340, 10500, 0.11, 1.84, tick * 15)
  }

  function melody(t, note, ticks, loud) {
    const hz = pitch(note)
    const hold = ticks * tick - 0.04
    tone(music, t, lead, hz, loud ? 0.116 : 0.085, hold + 0.35, hold, 0.022, -0.15).connect(echo)
    tone(music, t, pad, hz * 1.005, 0.049, hold + 0.3, hold, 0.035, 0.24)
    tone(music, t, bell, hz * 2, 0.025, 0.29)
  }

  function arrange(t, n) {
    const i = n % 16
    const bar = Math.floor(n / 16) % 32
    const part = Math.floor(bar / 8)
    const menu = score === 'menu'
    const duel = score === 'boss'
    const phrase = duel ? boss : flight
    const chord = chords[phrase[bar]]
    const heavy = duel && part !== 2
    const bridge = !duel && part === 1 && bar < 12
    const peak = !menu && part >= 2 && !heavy
    if (score === 'win' || score === 'loss') {
      if (n > 24) return
      const won = score === 'win'
      const notes = won ? [62, 69, 74, 78, 81, 85, 86] : [74, 71, 66, 62, 59, 54, 47]
      if (i % 4 === 0) melody(t, notes[n / 4], n === 24 ? 14 : 5, won)
      if (n === 0 || n === 16) {
        for (const note of won ? chords[n ? 'D' : 'G'] : chords[n ? 'B' : 'E']) {
          tone(music, t, pad, pitch(note), 0.081, n ? 4.5 : 2.7, 1, 0.12, 0.16)
        }
        if (won) air(music, t, 8600, 1900, 0.14, 1.8)
      }
      return
    }
    if (!menu && !bridge) drums(t, i, bar, heavy, bar === 15)
    if (!i && !menu && lowHealth) {
      tone(effects, t, 'sine', [98, 55], 0.25, 0.31)
      tone(effects, t + 0.19, 'sine', [84, 50], 0.2, 0.32)
    }
    const pulse = heavy ? [0, 3, 6, 10, 12, 14] : peak ? [0, 6, 12] : [0]
    if (pulse.includes(i)) {
      const beats = menu || bridge ? 16 : heavy ? 2 : peak ? (i === 12 ? 4 : 6) : 14
      const hold = beats * tick * 0.7
      const attack = menu || bridge ? 0.31 : heavy ? 0.009 : 0.088
      for (let v = 1; v <= 4; v++) {
        const hz = pitch(chord[v])
        const level = heavy ? 0.062 : 0.036
        tone(music, t, pad, hz * 0.997, level, hold + 0.53, hold, attack, -0.5)
        tone(music, t, pad, hz * 1.003, level, hold + 0.53, hold, attack, 0.5)
      }
    }
    if (menu || bridge) {
      if (!i) tone(music, t, bass, pitch(chord[0]), 0.095, 2.2, 0.9, 0.13)
    } else if ((heavy ? pulse : [0, 3, 6, 8, 10, 14]).includes(i)) {
      const hz = pitch(chord[0] + (i === 14 || i === 8 ? 12 : 0))
      tone(music, t, bass, hz, 0.175, 0.33, 0.118, i ? 0.017 : 0.06)
      if (heavy) tone(music, t, pad, hz * 2.01, 0.08, 0.3, 0.065)
    }
    if (i % (menu || bridge ? 4 : 2) === 0) {
      const v = [1, 3, 2, 4, 3, 2, 4, 2][i / 2]
      const hz = pitch(chord[v] + (heavy ? 0 : 12))
      tone(
        music,
        t,
        bell,
        hz,
        menu || bridge ? 0.078 : 0.042,
        0.49,
        0,
        0.008,
        i % 8 < 4 ? -0.5 : 0.5,
      ).connect(echo)
    }
    if (heavy && (i === 3 || i === 10 || i === 14)) {
      const hz = pitch(chord[i === 3 ? 4 : i === 10 ? 3 : 2] + 12)
      tone(music, t, lead, [hz * 1.012, hz], 0.082, 0.37, 0.035, 0.009, 0.3).connect(echo)
    }
    if (!menu && !bridge) {
      const motif = peak ? hook : ascent
      for (const [onset, note, length] of motif[bar % 8]) {
        if (i !== onset || (heavy && part === 0 && i !== 0)) continue
        melody(t, heavy ? (chord === chords.X ? 70 : note - 12) : note, length, peak)
      }
    }
  }

  function pump() {
    const now = ctx.currentTime
    if (next < now) next = now + 0.01
    while (next < now + 0.24) {
      arrange(next, step++)
      next += tick
    }
    if ((score === 'win' || score === 'loss') && step > 24) {
      clearInterval(timer)
      timer = null
    }
  }
  function sync() {
    if (!ctx) return
    clearTimeout(suspendTimer)
    const stop = muted || mode === 'paused'
    master.gain.setTargetAtTime(stop ? 0 : 0.9, ctx.currentTime, 0.015)
    if (stop) {
      clearInterval(timer)
      timer = null
      suspendTimer = setTimeout(() => ctx.suspend().catch(() => {}), 90)
      return
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    if (mode !== score) {
      const t = ctx.currentTime
      music?.gain.cancelScheduledValues(t)
      music?.gain.setTargetAtTime(0, t, 0.056)
      music = gain(master, mode === 'menu' ? 0.52 : 0.83)
      score = mode
      next = t + 0.035
      step = 0
      wind.gain.setTargetAtTime(0, t, 0.24)
      thrust.gain.setTargetAtTime(0, t, 0.22)
      pump()
    }
    if (!timer) timer = setInterval(pump, 45)
  }

  function update(speed, bank, danger) {
    lowHealth = danger
    if (!ctx || muted || (mode !== 'flight' && mode !== 'boss')) return
    const t = ctx.currentTime
    const turn = Math.abs(bank)
    thrust.gain.setTargetAtTime(0.018 + speed * 0.029, t, 0.14)
    motor.frequency.setTargetAtTime(55 + speed * 48 + turn * 9, t, 0.15)
    wind.gain.setTargetAtTime(0.045 + speed * 0.094 + turn * 0.05, t, 0.12)
    breeze.pan?.setTargetAtTime(bank * 0.65, t, 0.09)
    fan.frequency.setTargetAtTime(340 + speed * 1180 + turn * 560, t, 0.14)
  }

  function boom(t, size, pan) {
    tone(effects, t, 'triangle', [132, 28], 0.45 * size, 0.72, 0.055, 0.003, pan)
    air(effects, t, 2800, 147, 0.65 * size, 0.65, 0.005, pan)
    air(effects, t + 0.03, 420, 86, 0.85 * size, 1.4, 0.04, -pan)
  }
  function play(name) {
    if (!ctx || muted || mode === 'paused') return
    const t = ctx.currentTime
    const cooldown = name === 'warning' ? 0.41 : name === 'enemyShot' ? 0.14 : 0.055
    if (t - (last.get(name) ?? -1) < cooldown) return
    last.set(name, t)
    const fx = effects
    switch (name) {
      case 'click':
        tone(fx, t, bell, 987, 0.09, 0.1)
        tone(fx, t + 0.034, bell, 1480, 0.07, 0.11)
        break
      case 'launch':
      case 'boost':
      case 'roll': {
        const roll = name === 'roll'
        const launch = name === 'launch'
        const length = launch ? 1.6 : roll ? 0.55 : 0.93
        air(fx, t, 260, 5800, 0.38, length, length * 0.32, -0.7)
        air(fx, t + length * 0.22, 4100, 210, 0.3, length, 0.12, 0.7)
        tone(fx, t, pad, [75, launch ? 620 : 260], roll ? 0.09 : 0.16, length, length * 0.2, 0.08)
        if (!roll) tone(fx, t + length * 0.32, 'sine', [145, 31], 0.45, 0.63, 0.064)
        break
      }
      case 'shot':
        side *= -1
        tone(fx, t, 'triangle', [1200, 140], 0.064, 0.13, 0, 0.002, side * 0.35)
        tone(fx, t, 'sine', [350, 69], 0.115, 0.14)
        air(fx, t, 6200, 1200, 0.09, 0.094)
        break
      case 'enemyShot':
        tone(fx, t, pad, [310, 519], 0.053, 0.25, 0, 0.012)
        break
      case 'hit':
        air(fx, t, 7300, 1800, 0.21, 0.11)
        tone(fx, t, bell, [670, 290], 0.07, 0.09)
        break
      case 'hurt':
      case 'bossDown':
      case 'explode': {
        const big = name === 'bossDown'
        const hull = name === 'hurt'
        boom(t, big ? 1 : hull ? 0.86 : 0.63, 0)
        if (big) {
          boom(t + 0.21, 0.79, -0.6)
          boom(t + 0.43, 0.81, 0.68)
          boom(t + 0.82, 1.28, 0)
        }
        if (hull) {
          for (const offset of [0, 0.115, 0.23]) tone(fx, t + offset, 'sawtooth', [170, 80], 0.086, 0.19)
        }
        if (big || hull) {
          music.gain.cancelScheduledValues(t)
          music.gain.setTargetAtTime(0.18, t, 0.025)
          music.gain.setTargetAtTime(0.83, t + (big ? 0.8 : 0.18), 0.18)
        }
        break
      }
      case 'gate':
      case 'pickup': {
        const gate = name === 'gate'
        const notes = gate ? [71, 78, 81, 86] : [78, 81, 86, 90]
        notes.forEach((n, i) => {
          tone(fx, t + i * 0.055, bell, pitch(n), 0.114, 0.59, 0, 0.006, (i - 1.5) / 3).connect(echo)
        })
        if (gate) air(fx, t, 3200, 310, 0.24, 0.55, 0.08)
        break
      }
      case 'warning':
        for (const offset of [0, 0.16]) tone(fx, t + offset, lead, 831, 0.115, 0.16, 0.055)
        break
    }
  }

  return {
    unlock() {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext
        if (!Audio) return
        try {
          ctx = new Audio()
          init()
        } catch {
          ctx?.close().catch(() => {})
          ctx = null
          return
        }
      }
      sync()
    },
    setMuted(value) {
      muted = value
      sync()
    },
    setMode(value) {
      mode = value
      sync()
    },
    update,
    play,
  }
}
