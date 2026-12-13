import { clamp } from './dither'

/**
 * ポンタくん（柴ミックス）の写実的なリアルタイム描画。
 * 毛並み・焦げ茶のサドル・白い口元・細い脚・巻き尾・革の首輪・接地影を
 * サンプル用 canvas に描き、あとで 8×8 Bayer ディザにかける。
 */

export type PontaState = 'walk' | 'rest' | 'play'
export type PontaMode = 'auto' | PontaState

export class Ponta {
  xNorm = 0.64
  dir: 1 | -1 = -1
  targetX = 0.34
  speed = 0
  state: PontaState = 'walk'
  stateTimer = 0
  stateDuration = 7.5
  gait = 0
  tailPhase = 0
  breath = 0
  blinkTimer = 2.6
  blinking = false
  earTwitch = 0
  earTimer = 2.1
  walkW = 1
  restW = 0
  playW = 0
  mode: PontaMode = 'auto'

  onState?: (s: PontaState) => void

  constructor(onState?: (s: PontaState) => void) {
    this.onState = onState
  }

  setState(st: PontaState) {
    this.state = st
    this.stateTimer = 0
    if (st === 'walk') {
      this.stateDuration = 6.5 + Math.random() * 4.5
      this.targetX = this.xNorm > 0.5 ? 0.24 + Math.random() * 0.16 : 0.62 + Math.random() * 0.18
      this.dir = this.targetX >= this.xNorm ? 1 : -1
    } else if (st === 'rest') {
      this.stateDuration = 4.8 + Math.random() * 3.5
    } else {
      this.stateDuration = 4.2 + Math.random() * 2.5
    }
    this.onState?.(st)
  }

  update(dt: number) {
    this.stateTimer += dt
    this.breath += dt * (this.playW > 0.3 ? 4.8 : 1.75)

    this.blinkTimer -= dt
    if (this.blinkTimer <= 0) {
      this.blinking = !this.blinking
      this.blinkTimer = this.blinking ? 0.14 : 2.4 + Math.random() * 3.6
    }

    this.earTimer -= dt
    if (this.earTimer <= 0) {
      this.earTwitch = 1
      this.earTimer = 1.8 + Math.random() * 3.2
    }
    this.earTwitch = Math.max(0, this.earTwitch - dt * 4.2)

    if (this.stateTimer >= this.stateDuration) {
      if (this.mode === 'auto') {
        const r = Math.random()
        if (this.state === 'walk') this.setState(r < 0.6 ? 'rest' : 'play')
        else if (this.state === 'rest') this.setState(r < 0.72 ? 'walk' : 'play')
        else this.setState('walk')
      } else {
        this.setState(this.mode)
      }
    }

    const bk = Math.min(1, dt * 3.6)
    this.walkW += ((this.state === 'walk' ? 1 : 0) - this.walkW) * bk
    this.restW += ((this.state === 'rest' ? 1 : 0) - this.restW) * bk
    this.playW += ((this.state === 'play' ? 1 : 0) - this.playW) * bk

    let desired = 0
    if (this.state === 'walk') {
      const diff = this.targetX - this.xNorm
      if (Math.abs(diff) < 0.025) {
        if (this.mode === 'auto') this.setState(Math.random() < 0.65 ? 'rest' : 'play')
        else {
          this.targetX = this.xNorm > 0.5 ? 0.25 : 0.75
          this.dir = this.targetX >= this.xNorm ? 1 : -1
        }
      } else {
        this.dir = diff >= 0 ? 1 : -1
        desired = 0.055 // ギャラリーを歩くくらいの、ゆっくりした速さ
      }
    }

    this.speed += (desired - this.speed) * Math.min(1, dt * 4.0)
    this.xNorm = clamp(this.xNorm + this.dir * this.speed * dt, 0.18, 0.82)
    if (this.speed > 0.004) this.gait += dt * (3.6 + this.speed * 34)
    this.tailPhase += dt * (2.6 + this.playW * 9.5 + this.walkW * 1.4)
  }
}

/** 太もも／肩 → 関節 → 細い下腿 → 足先、の一本の脚 */
function drawLeg(
  c: CanvasRenderingContext2D,
  isFront: boolean,
  isFar: boolean,
  hipX: number,
  hipY: number,
  stride: number,
  lift: number,
  bowLean: number,
) {
  const shade = isFar ? 0.8 : 1.0
  const s = (v: number) => Math.round(v * shade)
  c.save()
  c.translate(hipX, hipY)

  const upperLen = isFront ? 54 : 52
  const lowerLen = isFront ? 56 : 58
  const a1 = isFront ? stride * 0.38 - bowLean * 0.65 : -0.22 + stride * 0.4 + bowLean * 0.18
  const a2 = isFront ? -lift * 0.48 - bowLean * 0.15 : 0.42 - lift * 0.35 - bowLean * 0.15

  const kneeX = Math.sin(a1) * upperLen
  const kneeY = Math.cos(a1) * upperLen
  const pawX = kneeX + Math.sin(a1 + a2) * lowerLen
  const pawY = kneeY + Math.cos(a1 + a2) * lowerLen

  const upper = c.createLinearGradient(0, 0, kneeX, kneeY)
  upper.addColorStop(0, `rgb(${s(168)},${s(108)},${s(62)})`)
  upper.addColorStop(1, `rgb(${s(192)},${s(138)},${s(88)})`)
  c.fillStyle = upper
  c.beginPath()
  const topW = isFront ? 15 : 22
  const midW = isFront ? 9.5 : 10.5
  c.moveTo(-topW, -4)
  c.quadraticCurveTo(isFront ? -topW * 0.7 : -topW * 1.05, upperLen * 0.45, kneeX - midW, kneeY)
  c.lineTo(kneeX + midW * 0.85, kneeY)
  c.quadraticCurveTo(topW * 0.9, upperLen * 0.4, topW * 0.85, -2)
  c.closePath()
  c.fill()

  const lower = c.createLinearGradient(kneeX, kneeY, pawX, pawY)
  lower.addColorStop(0, `rgb(${s(192)},${s(138)},${s(88)})`)
  lower.addColorStop(0.68, `rgb(${s(208)},${s(164)},${s(118)})`)
  lower.addColorStop(1, `rgb(${s(224)},${s(212)},${s(196)})`)
  c.fillStyle = lower
  c.beginPath()
  const ankleW = 6.2
  c.moveTo(kneeX - midW * 0.88, kneeY - 2)
  c.lineTo(pawX - ankleW, pawY - 4)
  c.lineTo(pawX + ankleW * 0.9, pawY - 4)
  c.lineTo(kneeX + midW * 0.82, kneeY - 2)
  c.closePath()
  c.fill()

  c.fillStyle = `rgb(${s(224)},${s(212)},${s(196)})`
  c.beginPath()
  c.ellipse(pawX + 5, pawY, 11.5, 5.5, 0, 0, Math.PI * 2)
  c.fill()

  c.fillStyle = `rgb(${s(38)},${s(34)},${s(32)})`
  c.beginPath()
  c.ellipse(pawX + 14.5, pawY + 1.5, 3.2, 2.2, 0.2, 0, Math.PI * 2)
  c.fill()

  c.restore()
}

/** 白い紙の上に、スタジオ照明のポンタくんを描く */
export function renderPonta(c: CanvasRenderingContext2D, bw: number, bh: number, p: Ponta) {
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, bw, bh)

  const isMobile = bw < bh * 0.95
  const unit = Math.min(bw, bh)
  const groundY = bh * (isMobile ? 0.72 : 0.74)
  // 頭（地面から約260）がヘッダーの下に収まる大きさまで
  const scale = Math.min(isMobile ? unit * 0.0029 : unit * 0.0033, (groundY * 0.84) / 260)
  const cx = bw * p.xNorm

  const moveW = clamp(p.speed / 0.04, 0, 1)
  const walkBob = moveW * Math.abs(Math.sin(p.gait)) * 4.5
  const playBounce = p.playW * Math.abs(Math.sin(p.breath * 1.4)) * 7.5
  const bowLean = p.playW * (0.42 + 0.14 * Math.sin(p.breath * 1.4))
  const breathExpand = Math.sin(p.breath) * 1.8

  // 1. 接地影
  const shW = 112 * scale
  const shH = 16 * scale
  const shY = groundY + 4 * scale
  const sh = c.createRadialGradient(cx, shY, shW * 0.1, cx, shY, shW)
  sh.addColorStop(0, 'rgba(42, 34, 28, 0.34)')
  sh.addColorStop(0.55, 'rgba(65, 55, 48, 0.15)')
  sh.addColorStop(1, 'rgba(255, 255, 255, 0)')
  c.fillStyle = sh
  c.beginPath()
  c.ellipse(cx, shY, shW, shH, 0, 0, Math.PI * 2)
  c.fill()

  // ポンタくんのローカル座標（右向きが基本、dir=-1 で反転）
  c.save()
  c.translate(cx, groundY - (108 + walkBob + playBounce) * scale)
  c.scale(p.dir * scale, scale)
  c.rotate(bowLean * 0.24)

  const leg = (phase: number) => [moveW * Math.sin(phase), moveW * Math.max(0, Math.cos(phase))]
  const [sFL, lFL] = leg(p.gait)
  const [sFR, lFR] = leg(p.gait + Math.PI)
  const [sBL, lBL] = leg(p.gait + Math.PI * 0.52)
  const [sBR, lBR] = leg(p.gait + Math.PI * 1.52)

  // 2. 奥側の脚
  drawLeg(c, false, true, -62, 6, sBR, lBR, bowLean)
  drawLeg(c, true, true, 54, 4, sFR, lFR, bowLean)

  // 3. 巻き尾
  c.save()
  c.translate(-74, -22)
  c.rotate(Math.sin(p.tailPhase) * (0.09 + p.playW * 0.22))
  const tail = c.createLinearGradient(-15, 0, -28, -82)
  tail.addColorStop(0, '#b87440')
  tail.addColorStop(0.42, '#dfcfb9')
  tail.addColorStop(0.76, '#8c532c')
  tail.addColorStop(1, '#382418')
  c.fillStyle = tail
  c.beginPath()
  c.moveTo(4, 10)
  c.bezierCurveTo(-34, -4, -46, -56, -8, -80)
  c.bezierCurveTo(18, -92, 34, -74, 24, -56)
  c.bezierCurveTo(14, -42, -6, -54, -14, -36)
  c.bezierCurveTo(-20, -20, -4, -6, 12, 2)
  c.closePath()
  c.fill()
  c.restore()

  // 4. 胴（深い胸と、引き締まった腹）
  const torso = c.createLinearGradient(0, -40, 0, 34)
  torso.addColorStop(0, '#8f5129')
  torso.addColorStop(0.45, '#be7740')
  torso.addColorStop(0.82, '#d8b48c')
  torso.addColorStop(1, '#ece2d4')
  c.fillStyle = torso
  c.beginPath()
  c.moveTo(-76, -16)
  c.bezierCurveTo(-48, -32, 10, -34, 56, -34)
  c.bezierCurveTo(84, -32, 92, -2, 76, 22 + breathExpand)
  c.bezierCurveTo(46, 36 + breathExpand, 10, 22, -24, 14)
  c.bezierCurveTo(-50, 12, -74, 18, -82, 2)
  c.closePath()
  c.fill()

  // 5. 肩の後ろの焦げ茶のサドルと、白い胸毛（胴の形で切り抜く）
  c.save()
  c.clip()
  const saddle = c.createRadialGradient(10, -24, 8, 2, -16, 66)
  saddle.addColorStop(0, 'rgba(38, 24, 16, 0.86)')
  saddle.addColorStop(0.55, 'rgba(56, 36, 24, 0.62)')
  saddle.addColorStop(1, 'rgba(180, 114, 60, 0)')
  c.fillStyle = saddle
  c.beginPath()
  c.ellipse(6, -18, 62, 34, -0.1, 0, Math.PI * 2)
  c.fill()
  const chest = c.createRadialGradient(80, 6, 4, 78, 8, 34)
  chest.addColorStop(0, 'rgba(242, 236, 226, 0.92)')
  chest.addColorStop(1, 'rgba(242, 236, 226, 0)')
  c.fillStyle = chest
  c.beginPath()
  c.arc(78, 8, 34, 0, Math.PI * 2)
  c.fill()
  c.restore()

  // 6. 手前の脚
  drawLeg(c, false, false, -56, 8, sBL, lBL, bowLean)
  drawLeg(c, true, false, 48, 6, sFL, lFL, bowLean)

  // 7. 首・革の首輪・頭
  c.save()
  c.translate(64, -22)
  c.rotate(moveW * Math.sin(p.gait * 2) * 0.03 - bowLean * 0.35)

  const neck = c.createLinearGradient(-16, 0, 26, -24)
  neck.addColorStop(0, '#7c4624')
  neck.addColorStop(0.55, '#bc743e')
  neck.addColorStop(1, '#e8ded0')
  c.fillStyle = neck
  c.beginPath()
  c.moveTo(-18, 12)
  c.bezierCurveTo(-14, -22, 4, -52, 20, -58)
  c.lineTo(42, -38)
  c.bezierCurveTo(36, -8, 26, 22, 8, 32)
  c.closePath()
  c.fill()

  c.strokeStyle = '#472116'
  c.lineWidth = 6.5
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(-4, -26)
  c.quadraticCurveTo(16, -12, 34, -14)
  c.stroke()

  c.strokeStyle = '#aba59e'
  c.lineWidth = 2
  c.beginPath()
  c.arc(33, -11, 3.5, 0, Math.PI * 2)
  c.stroke()

  c.translate(28, -56)

  // 奥の耳
  c.save()
  c.translate(2, -16)
  c.rotate(0.18 + p.earTwitch * 0.14)
  c.fillStyle = '#52321e'
  c.beginPath()
  c.moveTo(-10, 6)
  c.quadraticCurveTo(-8, -28, 2, -34)
  c.quadraticCurveTo(12, -20, 10, 6)
  c.closePath()
  c.fill()
  c.restore()

  // 頭と頬
  const head = c.createRadialGradient(8, -6, 4, 12, 2, 34)
  head.addColorStop(0, '#b86f3a')
  head.addColorStop(0.65, '#c98b58')
  head.addColorStop(1, '#e4dacb')
  c.fillStyle = head
  c.beginPath()
  c.ellipse(4, 0, 26, 22, -0.1, 0, Math.PI * 2)
  c.fill()

  // 白くなりかけた口元
  const muzzle = c.createLinearGradient(16, -6, 48, 12)
  muzzle.addColorStop(0, '#d4aa82')
  muzzle.addColorStop(0.45, '#ece6dc')
  muzzle.addColorStop(1, '#dcd5ca')
  c.fillStyle = muzzle
  c.beginPath()
  c.moveTo(16, -10)
  c.quadraticCurveTo(36, -8, 48, 0)
  c.quadraticCurveTo(50, 10, 42, 14)
  c.quadraticCurveTo(26, 17, 12, 12)
  c.closePath()
  c.fill()

  // 鼻
  c.fillStyle = '#1a1817'
  c.beginPath()
  c.ellipse(47, 1, 5.2, 4.0, 0.15, 0, Math.PI * 2)
  c.fill()

  // 目
  c.fillStyle = '#171412'
  c.beginPath()
  c.ellipse(21, -5, 4.4, (p.blinking ? 0.9 : 3.6) + 0.8, -0.1, 0, Math.PI * 2)
  c.fill()
  if (!p.blinking) {
    c.fillStyle = '#f2eee8'
    c.beginPath()
    c.arc(22.2, -6.2, 1.1, 0, Math.PI * 2)
    c.fill()
  }

  // 手前の耳
  c.save()
  c.translate(-8, -14)
  c.rotate(-0.14 - p.earTwitch * 0.18)
  const ear = c.createLinearGradient(0, -34, 0, 6)
  ear.addColorStop(0, '#3a2417')
  ear.addColorStop(0.55, '#9c5c30')
  ear.addColorStop(1, '#c4844e')
  c.fillStyle = ear
  c.beginPath()
  c.moveTo(-12, 8)
  c.quadraticCurveTo(-10, -28, 2, -36)
  c.quadraticCurveTo(14, -22, 12, 8)
  c.closePath()
  c.fill()
  c.fillStyle = 'rgba(236, 228, 214, 0.72)'
  c.beginPath()
  c.moveTo(-5, 4)
  c.quadraticCurveTo(-3, -18, 2, -23)
  c.quadraticCurveTo(7, -14, 6, 4)
  c.closePath()
  c.fill()
  c.restore()

  c.restore() // 首・頭
  c.restore() // ポンタくん
}
