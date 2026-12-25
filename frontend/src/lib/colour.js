/**
 * Colour maths for the editor. Everything works in OKLab, which separates
 * lightness (L) from colour (a, b), so an area can change colour while its
 * shadows, folds and texture stay exactly as they were.
 */
const LINEAR = new Float32Array(256)
for (let i = 0; i < 256; i++) {
  const c = i / 255
  LINEAR[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}
const GAMMA = new Uint8ClampedArray(4097)
for (let i = 0; i <= 4096; i++) {
  const c = i / 4096
  GAMMA[i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))
}
const encode = (v) => GAMMA[v <= 0 ? 0 : v >= 1 ? 4096 : (v * 4096 + 0.5) | 0]

export const NEUTRAL = { brightness: 0, contrast: 0, warmth: 0, saturation: 0 }

/** RGBA bytes to OKLab floats (3 per pixel). */
export function toLab(rgba) {
  const out = new Float32Array((rgba.length / 4) * 3)
  for (let i = 0, o = 0; i < rgba.length; i += 4, o += 3) {
    const r = LINEAR[rgba[i]], g = LINEAR[rgba[i + 1]], b = LINEAR[rgba[i + 2]]
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    out[o] = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
    out[o + 1] = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
    out[o + 2] = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  }
  return out
}

export function hexToLab(hex) {
  const n = parseInt(hex.slice(1), 16)
  return toLab([n >> 16, (n >> 8) & 255, n & 255, 255])
}

/** Average lightness of the painted area, used by "Match lightness". */
export function meanLightness(lab, mask) {
  let sum = 0, weight = 0
  for (let i = 0; i < mask.length; i++) if (mask[i]) { sum += lab[i * 3] * mask[i]; weight += mask[i] }
  return weight ? sum / weight : 0.5
}

/**
 * Apply colour layers, then the overall adjustments.
 * layers: [{ mask: Uint8Array, colour: '#rrggbb', strength: 0-100, lightness: 0-100, mean }]
 */
export function render(lab, out, layers, adjust) {
  const ready = layers.map((l) => ({ ...l, target: hexToLab(l.colour), k: l.strength / 100 / 255, shift: l.lightness / 100 }))
  const bright = adjust.brightness / 400
  const contrast = 1 + adjust.contrast / 130
  const colour = 1 + adjust.saturation / 100
  const warm = adjust.warmth / 1500
  for (let p = 0, i = 0, o = 0; i < lab.length; p++, i += 3, o += 4) {
    let L = lab[i], a = lab[i + 1], b = lab[i + 2]
    for (const layer of ready) {
      const m = layer.mask[p] * layer.k
      if (!m) continue
      const [tL, ta, tb] = layer.target
      L += (tL - layer.mean) * layer.shift * m
      // Colour naturally thins out near pure black and pure white.
      const room = L < tL ? L / Math.max(tL, 0.01) : (1 - L) / Math.max(1 - tL, 0.01)
      const f = Math.sqrt(Math.min(1, Math.max(0, room)))
      a += (ta * f - a) * m
      b += (tb * f - b) * m
    }
    L = (L - 0.55) * contrast + 0.55 + bright
    a = a * colour + warm * 0.35
    b = b * colour + warm
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
    out[o] = encode(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)
    out[o + 1] = encode(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)
    out[o + 2] = encode(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
    out[o + 3] = 255
  }
}

/** Select the connected area that has a similar colour to the clicked pixel. */
export function selectSimilar(lab, width, height, x, y, tolerance) {
  const mask = new Uint8Array(width * height)
  const seed = (y * width + x) * 3
  // A shadow dims lightness and colour together, so colour divided by lightness barely
  // changes across a fold. Comparing that ratio keeps shaded cloth in one piece.
  const ratio = (v, i) => v / Math.max(lab[i], 0.12)
  const L = lab[seed], a = ratio(lab[seed + 1], seed), b = ratio(lab[seed + 2], seed)
  const limit = (0.02 + tolerance * 0.0032) ** 2
  // Greys have no hue to compare, so lightness has to count for more there.
  const light = Math.hypot(a, b) > 0.12 ? 0.12 : 0.5
  const near = (p) => {
    const i = p * 3
    return ((lab[i] - L) * light) ** 2 + (ratio(lab[i + 1], i) - a) ** 2 + (ratio(lab[i + 2], i) - b) ** 2 <= limit
  }
  const stack = [y * width + x]
  mask[stack[0]] = 255
  while (stack.length) {
    const i = stack.pop(), cx = i % width
    const visit = (n) => { if (!mask[n] && near(n)) { mask[n] = 255; stack.push(n) } }
    if (cx > 0) visit(i - 1)
    if (cx < width - 1) visit(i + 1)
    if (i >= width) visit(i - width)
    if (i < width * (height - 1)) visit(i + width)
  }
  return soften(mask, width, height)
}

/** 3x3 average: soft edges, and pinholes inside the area get closed. */
function soften(mask, width, height) {
  const out = new Uint8Array(mask.length)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let sum = 0, n = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy
      if (X >= 0 && Y >= 0 && X < width && Y < height) { sum += mask[Y * width + X]; n++ }
    }
    const mean = sum / n
    out[y * width + x] = mean > 190 ? 255 : mean
  }
  return out
}

/** Paint a soft round dab along a line. Changes `mask` in place. */
export function paint(mask, width, height, from, to, size, erase) {
  const r = size / 2, dist = Math.hypot(to.x - from.x, to.y - from.y)
  const steps = Math.max(1, Math.ceil(dist / Math.max(1, r / 3)))
  for (let s = 0; s <= steps; s++) {
    const cx = from.x + ((to.x - from.x) * s) / steps, cy = from.y + ((to.y - from.y) * s) / steps
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(height - 1, cy + r); y++) {
      for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(width - 1, cx + r); x++) {
        const v = 255 * Math.min(1, Math.max(0, (r - Math.hypot(x + 0.5 - cx, y + 0.5 - cy)) / Math.max(1, r * 0.25)))
        const i = y * width + x
        mask[i] = erase ? Math.min(mask[i], 255 - v) : Math.max(mask[i], v)
      }
    }
  }
}

/** Rows [y0, y1) of `mask` stretched smoothly to the full-size photo. */
export function stretchMask(mask, w, h, W, H, y0, y1) {
  const out = new Uint8Array(W * (y1 - y0))
  for (let y = y0; y < y1; y++) {
    const sy = Math.min(h - 1, Math.max(0, ((y + 0.5) * h) / H - 0.5)), ya = sy | 0, yb = Math.min(h - 1, ya + 1), fy = sy - ya
    for (let x = 0; x < W; x++) {
      const sx = Math.min(w - 1, Math.max(0, ((x + 0.5) * w) / W - 0.5)), xa = sx | 0, xb = Math.min(w - 1, xa + 1), fx = sx - xa
      out[(y - y0) * W + x] = (mask[ya * w + xa] * (1 - fx) + mask[ya * w + xb] * fx) * (1 - fy) + (mask[yb * w + xa] * (1 - fx) + mask[yb * w + xb] * fx) * fy + 0.5
    }
  }
  return out
}
