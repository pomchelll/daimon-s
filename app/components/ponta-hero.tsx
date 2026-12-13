import { useEffect, useRef, useState } from 'react'
import { clamp, ditherPixels, ditherStore, useDither } from '~/lib/dither'
import { Ponta, type PontaMode, renderPonta } from '~/lib/ponta'
import { SiteHeader } from './site-chrome'

type Media =
  | { type: 'video'; name: string; film?: boolean }
  | { type: 'image'; name: string; img: HTMLImageElement }

/** ヒーローの既定：スタジオで撮ったポンタくんの動画（public/video/ponta.mp4） */
const FILM_SRC = '/video/ponta.mp4'
const FILM: Media = { type: 'video', name: 'PONTA FILM', film: true }

const MODES: PontaMode[] = ['auto', 'walk', 'play', 'rest']

/** 余白をとって、写真・動画を白い紙の中央に収める */
function drawMediaToSample(
  c: CanvasRenderingContext2D,
  src: CanvasImageSource,
  srcW: number,
  srcH: number,
  bw: number,
  bh: number,
  still: boolean,
  t: number,
) {
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, bw, bh)
  const availW = Math.max(1, bw * 0.92)
  const availH = Math.max(1, bh * 0.92)
  const aspect = srcW / srcH
  let dw = availW
  let dh = dw / aspect
  if (dh > availH) {
    dh = availH
    dw = dh * aspect
  }
  // 写真はゆっくり呼吸するように
  const scale = still ? 1 + Math.sin(t * 1.1) * 0.015 : 1
  const driftY = still ? Math.sin(t * 0.75) * bh * 0.008 : 0
  const fw = dw * scale
  const fh = dh * scale
  c.drawImage(src, (bw - fw) / 2, (bh - fh) / 2 + driftY, fw, fh)
}

/**
 * ポンタくんの動画をヒーローいっぱいに敷く。
 * 横長の画面は全面に、縦長の画面は横幅の1.5倍まで広げて中央を切り抜く。
 */
function drawFilmToSample(c: CanvasRenderingContext2D, video: HTMLVideoElement, bw: number, bh: number) {
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, bw, bh)
  const aspect = video.videoWidth / video.videoHeight
  let dw = Math.max(bw, bh * aspect)
  if (bw < bh) dw = Math.min(dw, bw * 1.5)
  const dh = dw / aspect
  // 縦長では少し下寄せにして、タイトルの下を歩かせる
  const oy = bw < bh ? (bh - dh) * 0.62 : (bh - dh) / 2
  c.drawImage(video, (bw - dw) / 2, oy, dw, dh)
}

/**
 * 撮影背景のグレーを紙の白まで持ち上げる（ポンタくんだけが網点になるように）。
 * 行ごとに左右の端の明るさを背景とみなし、行と時間の両方でならしてから割り戻す。
 */
function liftBackdrop(px: Uint8ClampedArray, bw: number, bh: number, prev: Float32Array | null) {
  const edge = Math.max(2, Math.round(bw * 0.04))
  const raw = new Float32Array(bh)
  for (let y = 0; y < bh; y++) {
    const row = y * bw
    let l = 0
    let r = 0
    for (let x = 0; x < edge; x++) {
      const a = (row + x) << 2
      const b = (row + bw - 1 - x) << 2
      l += px[a] * 0.2126 + px[a + 1] * 0.7152 + px[a + 2] * 0.0722
      r += px[b] * 0.2126 + px[b + 1] * 0.7152 + px[b + 2] * 0.0722
    }
    // しっぽが端にかかっても大丈夫なよう、明るい側を背景とする
    raw[y] = Math.max(l, r) / edge
  }
  const bg = new Float32Array(bh)
  const k = 4
  for (let y = 0; y < bh; y++) {
    let sum = 0
    let n = 0
    for (let j = Math.max(0, y - k); j <= Math.min(bh - 1, y + k); j++) {
      sum += raw[j]
      n++
    }
    const v = sum / n
    bg[y] = prev && prev.length === bh ? prev[y] + (v - prev[y]) * 0.2 : v
  }
  for (let y = 0; y < bh; y++) {
    const gain = 255 / clamp(bg[y], 60, 255)
    if (gain <= 1.001) continue
    const row = y * bw
    for (let x = 0; x < bw; x++) {
      const p = (row + x) << 2
      px[p] = px[p] * gain
      px[p + 1] = px[p + 1] * gain
      px[p + 2] = px[p + 2] * gain
    }
  }
  return bg
}

/**
 * フルスクリーンのヒーロー。ポンタくんの動画を網点で描く。
 * 動画が読めないあいだ（通信中・自動再生が止められたとき）は、コードで描いたポンタくんが歩く。
 * [ LAB ] で網点の調子を変えたり、手元の写真・動画を背景にできる（ブラウザ内だけで完結し、どこにも送らない）。
 */
export function PontaHero() {
  const cfg = useDither()
  const [labOpen, setLabOpen] = useState(false)
  const [mode, setMode] = useState<PontaMode>('auto')
  const [media, setMedia] = useState<Media | null>(FILM)
  const [speed, setSpeed] = useState(1)
  const [toast, setToast] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const line1Ref = useRef<HTMLSpanElement>(null)
  const line2Ref = useRef<HTMLSpanElement>(null)
  const mediaRef = useRef<Media | null>(FILM)
  const urlRef = useRef<string | null>(null)
  const pontaRef = useRef<Ponta | null>(null)
  if (!pontaRef.current) pontaRef.current = new Ponta()

  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const showToast = (msg: string) => {
    setToast(msg)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2600)
  }

  const applyMedia = (m: Media | null) => {
    mediaRef.current = m
    setMedia(m)
  }

  /* ---------- 描画ループ ---------- */
  useEffect(() => {
    const canvas = canvasRef.current
    const section = sectionRef.current
    const ctx = canvas?.getContext('2d', { alpha: false })
    const sample = document.createElement('canvas')
    const sctx = sample.getContext('2d', { willReadFrequently: true })
    const buf = document.createElement('canvas')
    const bctx = buf.getContext('2d', { alpha: false })
    const ponta = pontaRef.current
    if (!canvas || !section || !ctx || !sctx || !bctx || !ponta) return

    let bw = 0
    let bh = 0
    let out: ImageData | null = null
    let dirty = true
    let visible = true
    let time = 0
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      canvas.width = Math.max(1, Math.floor(rect.width))
      canvas.height = Math.max(1, Math.floor(rect.height))
      const f = ditherStore.get().fineness
      const nbw = Math.max(80, Math.ceil(canvas.width / f))
      const nbh = Math.max(80, Math.ceil(canvas.height / f))
      if (nbw !== bw || nbh !== bh) {
        bw = buf.width = sample.width = nbw
        bh = buf.height = sample.height = nbh
        out = bctx.createImageData(bw, bh)
      }
      dirty = true
    }

    ponta.setState('walk')
    resize()

    // 既定の動画を再生する。
    // iPhone の Safari は play() を呼ぶまで動画を読み込まないので、loadeddata を待たずにすぐ再生する。
    // 動きを減らす設定なら、最初のコマが出たところで止める。
    const video = videoRef.current
    const tryPlay = () => {
      if (!video || mediaRef.current?.type !== 'video' || !video.paused) return
      if (reduce.matches && video.readyState >= 2) return
      video.play().catch(() => {})
    }
    const onReady = () => {
      dirty = true
      if (reduce.matches) video?.pause()
    }
    // 自動再生が止められた端末（省電力モードなど）は、最初の操作で再生をやり直す
    const onGesture = () => tryPlay()
    if (video) {
      video.muted = true
      video.defaultMuted = true
      video.playsInline = true
      video.setAttribute('muted', '')
      video.setAttribute('playsinline', '')
      video.addEventListener('loadeddata', onReady)
      video.addEventListener('playing', onReady)
      video.src = FILM_SRC
      tryPlay()
      window.addEventListener('touchstart', onGesture, { passive: true })
      window.addEventListener('pointerdown', onGesture)
      document.addEventListener('visibilitychange', onGesture)
    }
    let backdrop: Float32Array | null = null

    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    const unsub = ditherStore.subscribe(resize)
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.01 })
    io.observe(section)

    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (!visible || !out) return
      const still = reduce.matches
      const m = mediaRef.current
      const video = videoRef.current
      let grain = false

      const videoReady = !!video && video.readyState >= 2 && video.videoWidth > 0

      if (m?.type === 'video' && videoReady) {
        if (still && !dirty) return
        if (m.film) drawFilmToSample(sctx, video, bw, bh)
        else drawMediaToSample(sctx, video, video.videoWidth, video.videoHeight, bw, bh, false, time)
      } else if (m?.type === 'video' && !m.film) {
        return
      } else if (m?.type === 'image') {
        if (still && !dirty) return
        time += still ? 0 : dt
        drawMediaToSample(sctx, m.img, m.img.naturalWidth, m.img.naturalHeight, bw, bh, true, time)
      } else {
        if (still && !dirty) return
        if (!still) ponta.update(dt)
        renderPonta(sctx, bw, bh, ponta)
        grain = true
      }

      const px = sctx.getImageData(0, 0, bw, bh).data
      if (m?.type === 'video' && m.film && videoReady) backdrop = liftBackdrop(px, bw, bh, backdrop)
      ditherPixels(px, out.data, bw, bh, ditherStore.get(), grain)
      bctx.putImageData(out, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(buf, 0, 0, bw, bh, 0, 0, canvas.width, canvas.height)
      dirty = false
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      unsub()
      video?.removeEventListener('loadeddata', onReady)
      video?.removeEventListener('playing', onReady)
      window.removeEventListener('touchstart', onGesture)
      window.removeEventListener('pointerdown', onGesture)
      document.removeEventListener('visibilitychange', onGesture)
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [])

  /* ---------- SHUUUU… を1行ぴったりに。DAIMON も同じ大きさに ---------- */
  useEffect(() => {
    const wrap = titleRef.current
    const line = line2Ref.current
    const first = line1Ref.current
    if (!wrap || !line || !first) return
    const fit = () => {
      line.style.fontSize = '100px'
      line.style.width = 'auto'
      line.style.display = 'inline-block'
      const natural = line.getBoundingClientRect().width
      line.style.width = ''
      line.style.display = ''
      if (natural > 0) {
        const size = `${clamp(Math.floor((wrap.clientWidth / natural) * 100 * 0.99), 14, 118)}px`
        line.style.fontSize = size
        first.style.fontSize = size
      }
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [])

  /* ---------- 写真・動画の読み込み ---------- */
  const loadFile = (file: File | undefined) => {
    if (!file) return
    const isVideo = file.type.startsWith('video/')
    if (!isVideo && !file.type.startsWith('image/')) {
      showToast('動画または写真ファイルを選んでください')
      return
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    const url = URL.createObjectURL(file)
    urlRef.current = url
    const name = file.name.slice(0, 22)

    if (isVideo) {
      const video = videoRef.current
      if (!video) return
      const onLoaded = () => {
        video.removeEventListener('loadeddata', onLoaded)
        video.playbackRate = speed
        video.play().catch(() => {})
        applyMedia({ type: 'video', name })
        showToast('動画を網点の背景にしました')
      }
      video.addEventListener('loadeddata', onLoaded)
      video.onerror = () => showToast('この動画形式は読み込めませんでした')
      video.src = url
    } else {
      const img = new Image()
      img.onload = () => {
        videoRef.current?.pause()
        applyMedia({ type: 'image', name, img })
        showToast('写真を網点の背景にしました')
      }
      img.onerror = () => showToast('この写真は読み込めませんでした')
      img.src = url
    }
  }

  const showFilm = () => {
    const video = videoRef.current
    if (!video) return
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
    if (!video.src.endsWith(FILM_SRC)) video.src = FILM_SRC
    video.playbackRate = speed
    video.play().catch(() => {})
    applyMedia(FILM)
  }

  const showDrawing = () => {
    videoRef.current?.pause()
    applyMedia(null)
    pontaRef.current?.setState(mode === 'auto' ? 'walk' : mode)
  }

  const chooseMode = (m: PontaMode) => {
    setMode(m)
    const p = pontaRef.current
    if (!p) return
    p.mode = m
    p.setState(m === 'auto' ? 'walk' : m)
  }

  /* ---------- ドラッグ＆ドロップ・Esc ---------- */
  useEffect(() => {
    let depth = 0
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files')
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth++
      setDragging(true)
    }
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault()
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDragging(false)
    }
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth = 0
      setDragging(false)
      loadFile(e.dataTransfer?.files[0])
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setLabOpen(false)
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragover', over)
    window.addEventListener('dragleave', leave)
    window.addEventListener('drop', drop)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragover', over)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('drop', drop)
      window.removeEventListener('keydown', key)
    }
  })

  const umber = Math.round(cfg.brownTint * 100)

  return (
    <>
      <input
        ref={fileRef}
        type='file'
        accept='video/*,image/*'
        className='sr-only'
        tabIndex={-1}
        onChange={(e) => {
          loadFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <video ref={videoRef} className='sr-only' muted loop playsInline preload='auto' aria-hidden tabIndex={-1} />

      <SiteHeader active='/'>
        <button
          type='button'
          className='lab-toggle'
          aria-expanded={labOpen}
          aria-controls='lab-drawer'
          onClick={() => setLabOpen((o) => !o)}
        >
          [ LAB ]
        </button>
      </SiteHeader>

      <aside id='lab-drawer' className={`lab-drawer ${labOpen ? 'open' : ''}`} aria-label='網点の調整' inert={!labOpen}>
        <div className='lab-head'>
          <span className='lab-title'>[ LAB ]</span>
          <button type='button' className='lab-close' onClick={() => setLabOpen(false)}>
            CLOSE ×
          </button>
        </div>

        <div className='lab-section'>
          <div className='lab-label-row'>
            <span>背景 (SOURCE)</span>
            <span className='lab-val'>{media ? (media.type === 'video' && media.film ? 'FILM' : 'MY MEDIA') : 'DRAWING'}</span>
          </div>
          <div className='lab-btn-row'>
            <button
              type='button'
              className='lab-btn'
              aria-pressed={media?.type === 'video' && !!media.film}
              onClick={showFilm}
            >
              ポンタの動画
            </button>
            <button type='button' className='lab-btn' aria-pressed={!media} onClick={showDrawing}>
              コードで描画
            </button>
          </div>
          <button
            type='button'
            className='lab-btn primary mt-[6px] w-full'
            onClick={() => fileRef.current?.click()}
          >
            + 手元の写真・動画で試す
          </button>
        </div>

        {!media && (
          <div className='lab-section'>
            <div className='lab-label-row'>
              <span>ポンタくんの行動</span>
              <span className='lab-val'>{mode.toUpperCase()}</span>
            </div>
            <div className='lab-mode-row'>
              {MODES.map((m) => (
                <button
                  key={m}
                  type='button'
                  className='lab-btn mono-sm'
                  aria-pressed={mode === m}
                  onClick={() => chooseMode(m)}
                >
                  {m.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        )}

        {media?.type === 'video' && (
          <Slider
            label='動画の再生速度'
            value={`${speed.toFixed(2).replace(/0$/, '')}x`}
            min={0.3}
            max={1.6}
            step={0.05}
            current={speed}
            onChange={(v) => {
              setSpeed(v)
              if (videoRef.current) videoRef.current.playbackRate = v
            }}
          />
        )}

        <div className='lab-divider' />

        <Slider
          label='ドットサイズ (DOT SIZE)'
          value={`${cfg.fineness}px`}
          min={1}
          max={6}
          step={1}
          current={cfg.fineness}
          onChange={(v) => ditherStore.set({ fineness: v })}
        />
        <Slider
          label='茶色ニュアンス (UMBER TINT)'
          value={`${umber}%`}
          min={0}
          max={100}
          step={1}
          current={umber}
          onChange={(v) => ditherStore.set({ brownTint: v / 100 })}
        />
        <Slider
          label='コントラスト (CONTRAST)'
          value={cfg.contrast.toFixed(2)}
          min={0.7}
          max={1.8}
          step={0.05}
          current={cfg.contrast}
          onChange={(v) => ditherStore.set({ contrast: v })}
        />
        <Slider
          label='背景の白馴染み (WHITE THRESHOLD)'
          value={String(cfg.whiteCutoff)}
          min={180}
          max={255}
          step={1}
          current={cfg.whiteCutoff}
          onChange={(v) => ditherStore.set({ whiteCutoff: v })}
        />
      </aside>

      <section className='hero' ref={sectionRef}>
        <canvas ref={canvasRef} className='hero-canvas dither-canvas' aria-hidden />
        <div className='hero-scrim' aria-hidden />

        <div className='hero-center'>
          <h1 className='hero-title' ref={titleRef}>
            <span className='hero-line-1' ref={line1Ref}>
              DAIMON
            </span>
            <span className='hero-line-2' ref={line2Ref}>
              SHUUUUUUUUUUUUUUUUUU
            </span>
          </h1>
        </div>

        <img className='hero-signature' src='/img/ponta-signature.png' alt='Ponta' width={502} height={286} />
        <div className='hero-rule' aria-hidden />
      </section>

      <div className={`drop-overlay ${dragging ? 'active' : ''}`} aria-hidden>
        <div className='text-base font-medium tracking-[0.08em]'>写真・動画をドロップして背景に設定</div>
        <div className='small-mono !text-[var(--umber)]'>MP4 / MOV / WebM / JPG / PNG → 8×8 BAYER MONO + UMBER</div>
      </div>

      <div className={`toast ${toast ? 'show' : ''}`} role='status' aria-live='polite'>
        {toast}
      </div>
    </>
  )
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  current,
  onChange,
}: {
  label: string
  value: string
  min: number
  max: number
  step: number
  current: number
  onChange: (v: number) => void
}) {
  return (
    <label className='lab-section block'>
      <span className='lab-label-row'>
        <span>{label}</span>
        <span className='lab-val'>{value}</span>
      </span>
      <input
        className='lab-range'
        type='range'
        min={min}
        max={max}
        step={step}
        value={current}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  )
}
