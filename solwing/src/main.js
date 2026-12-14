import { createAudio } from './audio.js'
import { createBattle } from './battle.js'
import { clamp, LIMIT, newGame, STEP, step } from './game.js'
import { byId, createHud, points } from './hud.js'
import { createView } from './view.js'

function read(key) {
  try {
    return localStorage.getItem(`solwing.${key}`)
  } catch {
    return null
  }
}
function save(key, value) {
  try {
    localStorage.setItem(`solwing.${key}`, String(value))
  } catch {
    /* Private sessions can still play. */
  }
}
function failure() {
  const el = byId('loading')
  el.hidden = false
  el.textContent = '3D描画を開始できません。WebGL 2 を有効にして再読み込みしてください。'
}
function start() {
  const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
  const canvas = byId('sky')
  const view = createView(canvas, reduced)
  const hud = createHud(view.camera)
  const battle = createBattle(view.scene)
  const audio = createAudio()
  const help = byId('help'),
    summary = byId('summary')
  let game = null,
    state = 'menu',
    muted = read('muted') === 'true',
    expert = false
  const scores = { normal: Number(read('best')) || 0, expert: Number(read('expert')) || 0 }
  const bestScore = () => (expert ? scores.expert : scores.normal)
  let last = performance.now(),
    elapsed = 0,
    accumulator = 0,
    endWait = 0
  let touch = matchMedia('(pointer:coarse)').matches
  const keys = new Set()
  let pointer = null
  const input = {}
  function release() {
    pointer = null
    byId('stick').hidden = true
    keys.clear()
    input.target = null
    input.dx = input.dy = 0
    input.boost = input.roll = false
  }
  function sound() {
    audio.setMuted(muted)
    byId('sound')
      .querySelector('use')
      .setAttribute('href', muted ? '#soundOff' : '#soundOn')
    byId('sound').setAttribute('aria-label', muted ? '音声をオン' : '音声をオフ')
  }
  function unlock() {
    audio.unlock()
    audio.play('click')
  }
  function mode(next) {
    state = next
    release()
    document.body.dataset.state = state
    byId('title').hidden = state !== 'menu'
    byId('pause').hidden = state !== 'flight'
    byId('flight').hidden = !game || state === 'menu'
    byId('best').textContent = points(bestScore())
    audio.setMode(state === 'flight' && game.boss ? 'boss' : state)
    last = performance.now()
    accumulator = 0
  }
  function launch() {
    unlock()
    summary.close()
    game = newGame(expert)
    elapsed = endWait = 0
    mode('flight')
    audio.play('launch')
  }
  function pause() {
    if (state !== 'flight' || game.end) return
    mode('paused')
    byId('caption').textContent = 'PAUSED'
    byId('result').textContent = '一時停止'
    byId('report').textContent = ''
    byId('resume').textContent = '再開する'
    summary.showModal()
    summary.scrollTop = 0
  }
  function resume() {
    if (state !== 'paused') return
    unlock()
    summary.close()
    mode('flight')
  }
  function finish() {
    const win = game.end === 'win',
      record = game.score > bestScore()
    if (record) {
      scores[expert ? 'expert' : 'normal'] = game.score
      save(expert ? 'expert' : 'best', game.score)
    }
    mode(game.end)
    byId('result').textContent = win ? '任務完了' : '作戦失敗'
    byId('caption').textContent = win ? 'MISSION COMPLETE' : 'GAME OVER'
    const rank = win ? (game.score >= 94000 ? 'S' : game.score >= 70000 ? 'A' : 'B') : 'C'
    byId('report').innerHTML = `<small>${record ? 'NEW BEST' : 'SCORE'}  /  RANK ${rank}</small>
      <strong>${points(game.score)}</strong><p><span>撃破<b>${game.kills}</b></span><span>リング<b>${game.rings}</b></span><span>最大連鎖<b>${game.maxChain}</b></span><span>完全回避<b>${game.perfect}</b></span></p>`
    byId('resume').textContent = 'もう一度'
    summary.showModal()
    summary.scrollTop = 0
  }
  function showGuide() {
    unlock()
    help.showModal()
    help.scrollTop = 0
  }
  byId('level').onclick = () => {
    unlock()
    expert = !expert
    document.body.classList.toggle('night', expert)
    byId('level').querySelector('span').textContent = expert ? 'EXPERT' : 'NORMAL'
    byId('best').textContent = points(bestScore())
    draw(0)
  }
  byId('play').onclick = launch
  byId('guide').onclick = byId('manual').onclick = showGuide
  byId('close').onclick = () => help.close()
  byId('pause').onclick = pause
  byId('resume').onclick = () => (state === 'paused' ? resume() : launch())
  byId('home').onclick = () => {
    unlock()
    summary.close()
    game = null
    elapsed = 0
    mode('menu')
  }
  summary.oncancel = (event) => {
    event.preventDefault()
    if (state === 'paused') resume()
  }
  byId('sound').onclick = () => {
    muted = !muted
    save('muted', muted)
    sound()
    unlock()
  }
  const screen = byId('screen')
  if (!document.fullscreenEnabled) screen.hidden = true
  screen.onclick = async () => {
    unlock()
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      screen.hidden = true
    }
  }
  document.addEventListener('fullscreenchange', () => {
    screen.querySelector('use').setAttribute('href', document.fullscreenElement ? '#contract' : '#expand')
    screen.setAttribute('aria-label', document.fullscreenElement ? '全画面を終了' : '全画面')
  })
  function skill(name) {
    if (state !== 'flight') return
    if (name === 'boost' && game.energy < 100 && !game.burst)
      game.notice = { text: `BURST  ${game.energy} / 100`, until: game.time + 1.2 }
    input[name] = true
  }
  for (const id of ['roll', 'boost']) {
    byId(id).onpointerdown = (event) => {
      event.preventDefault()
      skill(id)
    }
    byId(id).onclick = (e) => {
      if (!e.detail) skill(id)
    }
  }
  addEventListener('keydown', (e) => {
    if (help.open || e.metaKey || e.altKey || e.ctrlKey) return
    if (state === 'menu' && e.code === 'Enter' && e.target.tagName !== 'BUTTON' && !e.repeat) {
      launch()
      return
    }
    if (summary.open) return
    if (state !== 'flight') return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      if (!e.repeat) pause()
      return
    }
    if (
      ![
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'KeyA',
        'KeyD',
        'KeyW',
        'KeyS',
        'Space',
        'KeyX',
      ].includes(e.code)
    )
      return
    e.preventDefault()
    if (e.repeat) return
    if (e.code === 'Space') skill('roll')
    else if (e.code === 'KeyX') skill('boost')
    else {
      keys.add(e.code)
      input.target = null
    }
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  function move(event) {
    if (state !== 'flight') return
    if (event.pointerType === 'mouse') {
      touch = false
      input.target = {
        x: clamp((event.clientX / innerWidth) * 2 - 1, -1, 1) * LIMIT.x,
        y: clamp(1 - (event.clientY / innerHeight) * 2, -1, 1) * LIMIT.y,
      }
    } else if (pointer?.id === event.pointerId) {
      const x = event.clientX - pointer.x,
        y = event.clientY - pointer.y
      const radius = Math.min(innerWidth, innerHeight)
      input.target = {
        x: clamp(pointer.px + (x * 42) / radius, -LIMIT.x, LIMIT.x),
        y: clamp(pointer.py - (y * 35) / radius, -LIMIT.y, LIMIT.y),
      }
      const k = Math.min(1, 31 / Math.hypot(x, y))
      byId('stick').firstElementChild.style.transform = `translate(${x * k}px,${y * k}px)`
    }
  }
  canvas.onpointerdown = (e) => {
    if (state !== 'flight' || pointer) return
    if (e.pointerType !== 'mouse') {
      touch = true
      canvas.setPointerCapture(e.pointerId)
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, px: game.player.x, py: game.player.y }
      const stick = byId('stick')
      stick.style.left = `${e.clientX}px`
      stick.style.top = `${e.clientY}px`
      stick.hidden = false
    }
    move(e)
  }
  canvas.onpointermove = move
  canvas.onlostpointercapture = (e) => {
    if (e.pointerId === pointer?.id) {
      pointer = null
      byId('stick').hidden = true
    }
  }
  addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pause()
      audio.setMode('paused')
    } else {
      last = performance.now()
      audio.setMode(state === 'flight' && game.boss ? 'boss' : state)
    }
  })
  function draw(dt) {
    const fade = game && !reduced ? 1 - clamp(game.time / 1.18, 0, 1) : game ? 0 : 1
    battle(game, elapsed, dt, reduced)
    view.draw(elapsed, game, fade * fade * (3 - 2 * fade), expert)
    if (game) {
      hud.draw(game, touch)
      game.events.length = 0
    }
  }
  addEventListener('resize', () => {
    view.resize()
    hud.resize()
    draw(0)
  })
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    pause()
    failure()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    draw(0)
    byId('loading').hidden = true
  })
  const held = (a, b) => Number(keys.has(a) || keys.has(b))
  let frames = 0,
    period = 0
  function frame(now) {
    requestAnimationFrame(frame)
    if (document.hidden || !['menu', 'flight'].includes(state)) return
    if (state === 'menu' && now - last < (reduced ? 500 : 32)) return
    const dt = Math.min(0.12, Math.max(0, (now - last) * 0.001))
    last = now
    if (state === 'menu' && reduced && elapsed > 0) return
    elapsed += dt
    if (game) {
      frames++
      period += dt
      if (period >= 2) {
        view.adapt(frames / period)
        frames = period = 0
      }
      input.dx = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft')
      input.dy = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown')
      if (input.dx || input.dy) input.target = null
      accumulator += dt
      const stage = game.stage
      while (accumulator >= STEP) {
        step(game, input)
        input.roll = input.boost = false
        accumulator -= STEP
      }
      if (stage !== game.stage && game.boss) audio.setMode('boss')
      if (game.end) {
        endWait += dt
        game.shake = Math.max(0, game.shake - dt)
        game.flash = Math.max(0, game.flash - dt)
        if (endWait > (game.end === 'win' ? 1.7 : 0.65)) finish()
      }
      for (const e of game.events) audio.play(e.name)
      audio.update(game.burst ? 1 : 0.52, game.player.bank * 1.8, game.player.hp <= 30)
    }
    draw(dt)
  }
  sound()
  mode('menu')
  draw(0)
  byId('loading').hidden = true
  requestAnimationFrame(frame)
}
try {
  start()
} catch (error) {
  console.error(error)
  failure()
}
