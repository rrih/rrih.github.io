import { Vector3 } from 'three'
import { BOSS_AT, BURST_LENGTH, clamp, ROLL_COOLDOWN } from './game.js'

export const byId = (id) => document.getElementById(id)
export const points = (n) => String(n).padStart(6, '0')
function label(el, text) {
  if (el.textContent !== text) el.textContent = text
}
const hintFor = (g, touch) => {
  if (g.time < 5)
    return touch ? '画面をドラッグして、金のリングをくぐれ' : 'マウス移動 / WASD / 矢印キーでリングをくぐれ'
  if (g.time < 11) return '敵の正面に入ると自動で射撃'
  if (g.time > 14.9 && g.time < 18)
    return touch ? '赤いビームは上下移動か ROLL で回避' : '赤いビームは上下移動か SPACE で回避'
  if (g.energy >= 100 && g.time < 30) return touch ? 'BURST で一斉攻撃' : 'X キーでバースト発動'
  if (g.time > 95 && g.time < 101) return '中央のコアを狙え'
  return ''
}
export function createHud(camera) {
  const canvas = byId('sights')
  const ctx = canvas.getContext('2d')
  let w, h
  const pos = new Vector3()
  const xy = (a) => {
    pos.copy(a).project(camera)
    return [(1 + pos.x) * w * 0.5, (1 - pos.y) * h * 0.5]
  }
  const screenWidth = (a, radius) =>
    (radius * h * 0.5 * camera.projectionMatrix.elements[5]) / (camera.position.z - a.z)
  function resize() {
    w = innerWidth
    h = innerHeight
    const ratio = Math.min(2, devicePixelRatio)
    canvas.width = w * ratio
    canvas.height = h * ratio
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  resize()
  function draw(g, touch) {
    const p = g.player
    label(byId('points'), points(g.score))
    byId('hp').style.width = `${p.hp}%`
    byId('hp').style.background = p.hp <= 30 ? '#ff5965' : ''
    label(byId('chain'), g.chain > 1 ? `${g.chain} CHAIN   ×${Math.min(5, 1 + Math.floor(g.chain / 5))}` : '')
    const progress = g.boss ? Math.max(0, g.boss.hp / g.boss.max) : g.time / BOSS_AT
    byId('distance').style.width = `${progress * 100}%`
    byId('distance').style.background = g.boss ? '#ff3356' : ''
    label(
      byId('area'),
      [
        g.expert ? '01   /   MOONRISE' : '01   /   AZURE ISLES',
        g.expert ? '02   /   ECLIPSE' : '02   /   EMBER TIDE',
        'BOSS   /   SERAPH',
      ][g.stage],
    )
    const announce = g.announcement
    const sign = byId('announce')
    sign.hidden = !announce || announce.until <= g.time
    if (!sign.hidden) {
      label(sign.firstElementChild, announce.code)
      label(sign.lastElementChild, announce.text)
      sign.style.opacity = String(clamp((announce.until - g.time) * 2.6, 0, 1))
    }
    const hint = hintFor(g, touch)
    byId('hint').hidden = !hint
    label(byId('hint'), hint)
    byId('notice').hidden = !g.notice || g.notice.until <= g.time
    if (g.notice) label(byId('notice'), g.notice.text)
    byId('boost').style.setProperty('--pct', `${g.burst ? (g.burst / BURST_LENGTH) * 100 : g.energy}%`)
    byId('boost').classList.toggle('on', g.energy === 100 || g.burst > 0)
    byId('roll').style.setProperty('--pct', `${(1 - p.cool / ROLL_COOLDOWN) * 100}%`)
    byId('roll').style.opacity = p.cool > 0 ? '.61' : '1'
    ctx.clearRect(0, 0, w, h)
    const edge = g.flash ? '255,34,48' : g.burst ? '0,230,255' : p.spin ? '148,244,255' : null
    if (edge) {
      const grad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        h * 0.21,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.6,
      )
      grad.addColorStop(0, `rgba(${edge},0)`)
      grad.addColorStop(1, `rgba(${edge},${g.flash || 0.33})`)
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)
    }
    ctx.save()
    ctx.lineWidth = 2
    ctx.shadowColor = '#001f47b8'
    ctx.shadowBlur = 3
    // Direction marker stays visible when a target is outside a narrow phone view.
    const arrow = (a, color) => {
      const [x, y] = xy(a)
      if (x >= 19 && x <= w - 19) return
      ctx.save()
      ctx.translate(clamp(x, 20, w - 20), clamp(y, 100, h - 110))
      if (x < 19) ctx.scale(-1, 1)
      ctx.beginPath()
      ctx.moveTo(-7, -10)
      ctx.lineTo(4, 0)
      ctx.lineTo(-7, 10)
      ctx.strokeStyle = color
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.restore()
    }
    const ring = g.gates.find((a) => a.z < 0)
    if (ring) arrow(ring, '#ffdc33')
    for (const e of g.targets) {
      if (e.age < 0 || e.z > -5) continue
      if (e.z > -55) arrow(e, '#ff3f53')
      const [x, y] = xy(e)
      const r = clamp(screenWidth(e, e.type === 'boss' ? 4 : e.type === 'guard' ? 3.3 : 2.6), 13, h * 0.14)
      if (e === g.lock) {
        ctx.strokeStyle = g.burst ? '#fffc56' : '#7fffe4'
        for (let j = 0; j < 4; j++) {
          const angle = j * Math.PI * 0.5
          ctx.beginPath()
          ctx.arc(x, y, r, angle + 0.39, angle + 1.18)
          ctx.stroke()
        }
        ctx.fillStyle = 'white'
        ctx.fillRect(x - 2, y - 2, 4, 4)
      }
      if (e.type !== 'boss' && e.z > -58) {
        ctx.fillStyle = '#1d123de0'
        ctx.fillRect(x - r * 0.64 - 1, y - r - 7, r * 1.28 + 2, 5)
        ctx.fillStyle = e.charge > 0.5 ? '#fff048' : '#ff4265'
        ctx.fillRect(x - r * 0.64, y - r - 6, (r * 1.28 * e.hp) / e.max, 3)
      }
    }
    // Draw the impact point on the flight plane during a projectile's final approach.
    for (const a of g.bolts) {
      const eta = -a.z / a.dz
      if (eta <= 0 || eta > 1.2) continue
      const end = { x: a.x + eta * a.dx, y: a.y + eta * a.dy, z: 0 }
      if (Math.hypot(end.x - p.x, end.y - p.y) > 3.8) continue
      const [x, y] = xy(end)
      ctx.beginPath()
      ctx.arc(x, y, screenWidth(end, 1.34) * (0.75 + eta * 0.38), 0, Math.PI * 2)
      ctx.strokeStyle = `rgba(255,31,66,${0.96 - 0.62 * eta})`
      ctx.stroke()
    }
    if (!g.lock && !p.spin) {
      const [x, y] = xy({ x: p.x, y: p.y, z: -24 })
      ctx.strokeStyle = '#ffffffdc'
      ctx.beginPath()
      ctx.arc(x, y, 10, 0, Math.PI * 2)
      for (const d of [-1, 1]) {
        ctx.moveTo(x + 6 * d, y)
        ctx.lineTo(x + 18 * d, y)
      }
      ctx.stroke()
    }
    ctx.restore()
  }
  return { draw, resize }
}
