import { useSyncExternalStore } from 'react'

/**
 * 8×8 Bayer の網点ディザ（紙・墨・アンバー）。
 * ヒーローのポンタくん、カードのサムネイル、プロフィール写真で共通に使う。
 */

export type DitherConfig = {
  /** ドットの大きさ（px, 1..6） */
  fineness: number
  /** 茶色のニュアンス（0..1） */
  brownTint: number
  /** コントラスト（0.7..1.8） */
  contrast: number
  /** これより明るい画素は紙色にする（180..255） */
  whiteCutoff: number
}

export const DEFAULT_DITHER: DitherConfig = {
  fineness: 2,
  brownTint: 0.34,
  contrast: 1.15,
  whiteCutoff: 236,
}

/* ---------- LAB の設定をページ全体で共有する小さなストア ---------- */
let current = DEFAULT_DITHER
const listeners = new Set<() => void>()

export const ditherStore = {
  get: () => current,
  set(patch: Partial<DitherConfig>) {
    current = { ...current, ...patch }
    listeners.forEach((l) => l())
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
}

export function useDither() {
  return useSyncExternalStore(ditherStore.subscribe, ditherStore.get, () => DEFAULT_DITHER)
}

/* ---------- Bayer & palette ---------- */
const BAYER_8X8 = new Float32Array(
  [
    0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62,
    30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31,
    55, 23, 61, 29, 53, 21,
  ].map((v) => (v + 0.5) / 64),
)

const PAPER = [255, 255, 255]
const DEEP_INK = [27, 22, 18]
const CHARCOAL = [38, 31, 25]
const UMBER = [110, 76, 52]

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)

function paper(out: Uint8ClampedArray, idx: number) {
  out[idx] = PAPER[0]
  out[idx + 1] = PAPER[1]
  out[idx + 2] = PAPER[2]
  out[idx + 3] = 255
}

/** 1画素ぶんの網点を書く。lum は 0..255、warmth は 0..1（茶色っぽさ） */
export function writeDitherPixel(
  out: Uint8ClampedArray,
  idx: number,
  lum: number,
  warmth: number,
  x: number,
  y: number,
  cfg: DitherConfig,
) {
  const { brownTint, contrast, whiteCutoff } = cfg
  if (lum >= whiteCutoff) return paper(out, idx)

  let norm = ((lum / whiteCutoff - 0.5) * contrast) + 0.5
  if (norm >= 0.995) return paper(out, idx)
  if (norm < 0) norm = 0

  if (norm >= BAYER_8X8[((y & 7) << 3) + (x & 7)]) return paper(out, idx)

  // 深い影は墨、中間調にだけアンバーをのせる
  const midWeight = clamp(norm * 1.5, 0, 1)
  const brown = clamp(brownTint + warmth * 0.35 * (brownTint > 0.02 ? 1 : 0), 0, 1)
  const midR = CHARCOAL[0] + (UMBER[0] - CHARCOAL[0]) * brown
  const midG = CHARCOAL[1] + (UMBER[1] - CHARCOAL[1]) * brown
  const midB = CHARCOAL[2] + (UMBER[2] - CHARCOAL[2]) * brown
  out[idx] = (DEEP_INK[0] + (midR - DEEP_INK[0]) * midWeight) | 0
  out[idx + 1] = (DEEP_INK[1] + (midG - DEEP_INK[1]) * midWeight) | 0
  out[idx + 2] = (DEEP_INK[2] + (midB - DEEP_INK[2]) * midWeight) | 0
  out[idx + 3] = 255
}

/** RGBA のピクセル列を丸ごとディザにかける */
export function ditherPixels(
  src: Uint8ClampedArray,
  out: Uint8ClampedArray,
  bw: number,
  bh: number,
  cfg: DitherConfig,
  furGrain = false,
) {
  for (let y = 0; y < bh; y++) {
    const row = y * bw
    for (let x = 0; x < bw; x++) {
      const p = (row + x) << 2
      const r = src[p]
      const b = src[p + 2]
      let lum = 0.2126 * r + 0.7152 * src[p + 1] + 0.0722 * b
      // ポンタくんの毛並みのような細かい粒
      if (furGrain && lum < cfg.whiteCutoff - 6) {
        lum = clamp(lum + Math.sin(x * 1.7 + y * 0.9) * Math.cos(x * 0.6 - y * 1.4) * 7.5, 0, 255)
      }
      writeDitherPixel(out, p, lum, clamp((r - b) / 120, 0, 1), x, y, cfg)
    }
  }
}

/* ---------- 画像のない記事に描く、4種類の光の習作 ---------- */
export const STUDIES = ['colonnade', 'organicFur', 'prism', 'horizon'] as const
export type Study = (typeof STUDIES)[number]

/** 文字列から 0..1 の安定した値を作る */
export function hashSeed(key: string) {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619)
  return ((h >>> 0) % 10000) / 10000
}

function studyPixel(study: Study, u: number, v: number): [number, number] {
  if (study === 'colonnade') {
    const pillar = Math.sin((u * 1.15 + v * 0.42) * Math.PI * 5.0)
    const soft = 0.5 + 0.5 * Math.tanh((pillar - 0.15) * 4.5)
    const floorGrad = 0.72 + 0.28 * (1 - v)
    const beam = Math.exp(-Math.pow((u - 0.62 + v * 0.2) * 2.4, 2)) * 0.22
    const lum = ((1 - soft) * 0.72 + (pillar > 0.15 ? 0.22 : 0.88) * 0.22 + beam) * floorGrad * 255
    return [lum, (1 - soft) * 0.45]
  }
  if (study === 'organicFur') {
    const cx = u - 0.5
    const cy = v - 0.54
    const r = Math.sqrt(cx * cx * 1.2 + cy * cy * 0.9)
    const fiber = Math.sin(u * 48 + Math.sin(v * 14) * 2.2) * 0.06 + Math.cos(v * 34 - u * 18) * 0.05
    const form = Math.exp(-r * r * 5.2)
    const rim = Math.exp(-Math.pow((r - 0.34) * 9.0, 2)) * 0.35
    return [(0.94 - form * 0.76 + fiber + rim * (u < 0.5 ? 1 : -0.3)) * 255, form * 0.85]
  }
  if (study === 'prism') {
    const dx = u - 0.5
    const dy = v - 0.5
    const tri = Math.max(Math.abs(dx) * 1.7 + dy * 0.9, -dy * 1.4)
    const refract = Math.sin(u * 12 - v * 9 + Math.exp(-tri * 4) * 5.0) * 0.18
    const facet =
      tri < 0.36 ? 0.34 + (u + v) * 0.32 + refract : 0.86 - Math.exp(-Math.pow((u - 0.5) * 3, 2)) * 0.18
    return [facet * 255, tri < 0.36 ? 0.4 : 0.1]
  }
  const horizon = 0.46
  if (v < horizon) {
    const mist =
      0.68 + 0.28 * (1 - v / horizon) - Math.exp(-Math.pow((u - 0.38) * 2.2, 2)) * 0.18 * (v / horizon)
    return [mist * 255, 0.2]
  }
  const depth = (v - horizon) / (1 - horizon)
  const ripple = Math.sin(depth * 42 + Math.sin(u * 10) * 1.5) * (0.08 * (1 - depth * 0.5))
  const reflect =
    0.54 - depth * 0.32 + ripple + Math.exp(-Math.pow((u - 0.38) * 3.5, 2)) * 0.24 * (1 - depth)
  return [reflect * 255, 0.35 + depth * 0.3]
}

/** 習作を out に描く。seed で左右反転・位置ずらしをして、記事ごとに少しずつ変える */
export function renderStudy(out: Uint8ClampedArray, bw: number, bh: number, study: Study, seed: number, cfg: DitherConfig) {
  const flip = seed > 0.5
  const shift = (seed * 7.31) % 1 * 0.24 - 0.12
  for (let y = 0; y < bh; y++) {
    const v = y / bh
    const row = y * bw
    for (let x = 0; x < bw; x++) {
      let u = x / bw
      if (flip) u = 1 - u
      const [lum, warmth] = studyPixel(study, u + shift, v)
      writeDitherPixel(out, (row + x) << 2, clamp(lum, 0, 255), warmth, x, y, cfg)
    }
  }
}

/* ---------- canvas に描く ---------- */
export type DitherSource =
  | { kind: 'study'; study: Study; seed: number }
  | { kind: 'image'; image: HTMLImageElement; fit?: 'cover' | 'contain' }

/**
 * canvas を表示サイズに合わせ、ディザした絵を描く。
 * 画像が別オリジンで読めない（CORS）ときは false を返す。
 */
export function paintDither(canvas: HTMLCanvasElement, source: DitherSource, cfg: DitherConfig) {
  const rect = canvas.getBoundingClientRect()
  const w = Math.max(60, Math.floor(rect.width))
  const h = Math.max(45, Math.floor(rect.height))
  const bw = Math.max(48, Math.ceil(w / cfg.fineness))
  const bh = Math.max(36, Math.ceil(h / cfg.fineness))

  const buf = document.createElement('canvas')
  buf.width = bw
  buf.height = bh
  const bctx = buf.getContext('2d', { willReadFrequently: true })
  if (!bctx) return true
  const imgData = bctx.createImageData(bw, bh)

  if (source.kind === 'study') {
    renderStudy(imgData.data, bw, bh, source.study, source.seed, cfg)
  } else {
    const img = source.image
    bctx.fillStyle = '#ffffff'
    bctx.fillRect(0, 0, bw, bh)
    const aspect = img.naturalWidth / img.naturalHeight
    let dw = bw
    let dh = bw / aspect
    const cover = (source.fit ?? 'cover') === 'cover'
    if (cover ? dh < bh : dh > bh) {
      dh = bh
      dw = dh * aspect
    }
    bctx.drawImage(img, (bw - dw) / 2, (bh - dh) / 2, dw, dh)
    let px: Uint8ClampedArray
    try {
      px = bctx.getImageData(0, 0, bw, bh).data
    } catch {
      return false
    }
    ditherPixels(px, imgData.data, bw, bh, cfg)
  }

  bctx.putImageData(imgData, 0, 0)
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return true
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(buf, 0, 0, bw, bh, 0, 0, w, h)
  return true
}
