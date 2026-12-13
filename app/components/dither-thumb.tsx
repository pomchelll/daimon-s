import { useEffect, useRef, useState } from 'react'
import { STUDIES, hashSeed, paintDither, useDither, type DitherSource } from '~/lib/dither'

/**
 * 網点ディザのサムネイル。
 * 画像があれば画像を、なければ seed から選んだ光の習作を描く。
 * 画像が CORS で読めないときは、普通の <img> にセピアをかけて出す。
 */
export function DitherThumb({
  seed,
  image,
  fit = 'cover',
  className = '',
}: {
  seed: string
  image?: string
  fit?: 'cover' | 'contain'
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const cfg = useDither()
  const [img, setImg] = useState<HTMLImageElement | null>(null)
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    if (!image) return
    const el = new Image()
    el.crossOrigin = 'anonymous'
    el.decoding = 'async'
    el.onload = () => setImg(el)
    el.onerror = () => setFallback(true)
    el.src = image
    return () => {
      el.onload = null
      el.onerror = null
    }
  }, [image])

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || fallback) return
    if (image && !img) return
    const n = hashSeed(seed)
    const source: DitherSource = img
      ? { kind: 'image', image: img, fit }
      : { kind: 'study', study: STUDIES[Math.floor(n * STUDIES.length)], seed: (n * 13.7) % 1 }

    let width = 0
    const draw = () => {
      if (!paintDither(canvas, source, cfg)) setFallback(true)
    }
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width)
      if (w === width) return
      width = w
      draw()
    })
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [seed, image, img, fit, cfg, fallback])

  if (fallback && image) {
    return (
      <img
        src={image}
        alt=''
        loading='lazy'
        className={`${className} grayscale sepia-[0.3]`}
        style={{ objectFit: fit }}
      />
    )
  }
  return <canvas ref={ref} className={`dither-canvas ${className}`} aria-hidden />
}
