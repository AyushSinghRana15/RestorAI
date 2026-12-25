import { useEffect, useRef, useState } from 'react'
import { NEUTRAL, meanLightness, render, selectSimilar, toLab } from '../lib/colour'

const CHOICES = [[null, 'Original', '#a5281b'], ['#2f7f86', 'Teal', '#2f7f86'], ['#2d5fa8', 'Blue', '#2d5fa8'], ['#d99a1e', 'Yellow', '#d99a1e'], ['#6b4a9c', 'Purple', '#6b4a9c'], ['#4f7d3a', 'Green', '#4f7d3a']]
const SPOTS = [[0.17, 0.62], [0.72, 0.57], [0.477, 0.568], [0.36, 0.68]]   // points on the saucer, cup and handle

/** The real colour editor maths, running live on a sample photo. */
export default function CupDemo() {
  const canvas = useRef(null)
  const photo = useRef(null)
  const [ready, setReady] = useState(false)
  const [colour, setColour] = useState('#2f7f86')

  useEffect(() => {
    const img = new Image()
    img.onload = () => {
      const c = canvas.current
      if (!c) return
      c.width = img.naturalWidth; c.height = img.naturalHeight
      const ctx = c.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(img, 0, 0)
      const lab = toLab(ctx.getImageData(0, 0, c.width, c.height).data)
      const mask = new Uint8Array(c.width * c.height)
      for (const [x, y] of SPOTS) {
        const part = selectSimilar(lab, c.width, c.height, Math.round(x * c.width), Math.round(y * c.height), 18)
        for (let i = 0; i < mask.length; i++) if (part[i] > mask[i]) mask[i] = part[i]
      }
      photo.current = { lab, mask, mean: meanLightness(lab, mask) }
      setReady(true)
    }
    img.src = '/samples/cup.jpg'
  }, [])

  useEffect(() => {
    if (!ready) return
    const { lab, mask, mean } = photo.current, c = canvas.current, ctx = c.getContext('2d')
    const px = ctx.createImageData(c.width, c.height)
    render(lab, px.data, colour ? [{ mask, mean, colour, strength: 95, lightness: 25 }] : [], NEUTRAL)
    ctx.putImageData(px, 0, 0)
  }, [ready, colour])

  return (
    <div className="print">
      <canvas ref={canvas} width="600" height="400" role="img" aria-label="A coffee cup and saucer shown in the chosen colour" className="w-full rounded-lg bg-mat" />
      <div className="flex flex-wrap items-center gap-3 px-1 pb-1 pt-4">
        <span className="text-sm font-bold">Pick a colour</span>
        {CHOICES.map(([value, name, swatch]) => (
          <button key={name} type="button" aria-label={name} title={name} aria-pressed={colour === value} onClick={() => setColour(value)}
            className={`h-9 w-9 rounded-full transition hover:scale-110 ${colour === value ? 'ring-[3px] ring-ink ring-offset-2' : ''}`} style={{ background: swatch }} />
        ))}
      </div>
    </div>
  )
}
