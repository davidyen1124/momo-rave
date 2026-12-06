// The lettering on the page, laid over the panels in HTML: sound effects in katakana with a small English gloss
// beside each (the way translated manga print them), square narration boxes saying what Momo is doing, and
// speech balloons for the cats. Each belongs to a panel and goes when the page is re-cut.

export const SFX = {
  don: ['ドン', 'BOOM'],
  dodon: ['ドドン', 'BA-BOOM'],
  zun: ['ズン', 'THUMP'],
  zunzun: ['ズンズン', 'THUMP THUMP'],
  gogogo: ['ゴゴゴ', 'RUMBLE'],
  shiin: ['シーン', 'SILENCE'],
  nya: ['ニャー', 'MEOW'],
  nyan: ['ニャン', 'MEW'],
  nyanya: ['ニャニャ', 'MEOW MEOW'],
  kyu: ['キュッ', 'SQUEAK'],
  chirin: ['チリン', 'JINGLE'],
  gatan: ['ガタンゴトン', 'CLACK-CLACK'],
  gacha: ['ガチャ', 'CLICK'],
  waa: ['ワー', 'WOO'],
  poto: ['ポトッ', 'DROP'],
  shu: ['シュッ', 'SWISH'],
  piku: ['ピクッ', 'TWITCH'],
  kirakira: ['キラキラ', 'SPARKLE'],
  pyon: ['ピョン', 'HOP'],
  noridori: ['ノリノリ', 'GROOVING'],
  zawa: ['ザワザワ', 'MURMUR'],
  kururi: ['クルッ', 'SPIN'],
  supi: ['スピー', 'SNORE'],
  hyuu: ['ヒュ〜', 'WHEE'],
  doon: ['ドーン', 'KABOOM'],
  pikon: ['ピコン', 'BLINK'],
}

export function createInk(root, page) {
  const live = new Set() // { el, panel, until }
  let narration = null
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')

  function add(el, panel, life) {
    root.appendChild(el)
    const item = { el, panel, until: performance.now() + life * 1000 }
    live.add(item)
    return item
  }
  function drop(item) {
    item.el.remove()
    live.delete(item)
  }
  const perPanel = (panel) => [...live].filter((x) => x.panel === panel && x.el.classList.contains('sfx')).length

  // a sound effect in a panel. x, y: where in the panel (0..1 of its box, the lettering's centre); size: 1 is a
  // normal one, 2 a huge one
  function sfx(panel, key, { x, y, size = 1, dark = false, life = 1.3, rotate } = {}) {
    if (!panel || perPanel(panel) >= 2) return null
    const [ja, en] = SFX[key] || [key, '']
    const b = panel.box
    const px = Math.max(26, Math.min(170, Math.min(b.w, b.h) * 0.24 * size))
    const el = document.createElement('div')
    el.className = 'sfx' + (dark ? ' dark' : '')
    // each glyph a little bigger or smaller and off its line, the way they are lettered by hand
    el.innerHTML = [...ja].map((ch, i) => `<span style="transform:translateY(${((i * 37) % 7) - 3}%) scale(${1 + (((i * 53) % 9) - 4) / 40})">${ch}</span>`).join('') + (en ? `<small>${en}</small>` : '')
    el.style.setProperty('--size', px + 'px')
    el.style.setProperty('--life', life + 's')
    el.style.setProperty('--r', (rotate ?? (Math.random() * 18 - 9)) + 'deg')
    const fx = x ?? 0.12 + Math.random() * 0.5
    const fy = y ?? 0.1 + Math.random() * 0.45
    // place by its top-left; the width is a guess (a glyph is about one em), kept inside the panel
    const w = px * (ja.length + (en ? en.length * 0.12 : 0))
    const left = Math.max(b.x + 4, Math.min(b.x + b.w - w - 4, b.x + fx * b.w - w / 2))
    const top = Math.max(b.y + 4, Math.min(b.y + b.h - px * 1.2, b.y + fy * b.h - px / 2))
    el.style.setProperty('--x', left + 'px')
    el.style.setProperty('--y', top + 'px')
    el.addEventListener('animationend', () => item && drop(item))
    const item = add(el, panel, life + 0.2)
    return item
  }

  // what Momo is doing, in the corner of the first panel (top right: where a manga page starts)
  function narrate(text, { asked = false, seconds = 3.2 } = {}) {
    const p = page.panels[0]
    if (!p) return
    if (narration) {
      const old = narration
      old.el.classList.add('leaving')
      setTimeout(() => drop(old), 300)
    }
    const el = document.createElement('p')
    el.className = 'narration' + (asked ? ' asked' : '')
    el.textContent = text
    const b = p.box
    const inset = Math.max(6, page.size.border * 3)
    const w = Math.min(280, b.w * 0.62)
    el.style.setProperty('--w', w + 'px')
    root.appendChild(el)
    const real = el.getBoundingClientRect().width || w
    // the corner of the panel's own outline, not of its box (a slanted panel's corner is inside the box)
    const tr = p.poly[1]
    el.style.setProperty('--x', Math.max(b.x + inset, Math.min(tr[0], window.innerWidth - page.size.margin.right) - real - inset) + 'px')
    el.style.setProperty('--y', Math.max(b.y + inset, tr[1] + inset, page.size.margin.top + inset) + 'px')
    root.removeChild(el)
    narration = add(el, p, seconds)
  }

  // a speech balloon at a point on the screen (a cat's head), its tail pointing down at it
  function balloon(panel, sx, sy, text, { shout = false, life = 1.5 } = {}) {
    if (!panel) return null
    const el = document.createElement('div')
    el.className = 'balloon' + (shout ? ' shout' : '')
    const b = panel.box
    const size = Math.max(16, Math.min(30, Math.min(b.w, b.h) * 0.07))
    el.style.setProperty('--size', size + 'px')
    el.style.setProperty('--life', life + 's')
    el.innerHTML = `<b><span></span></b>`
    el.querySelector('span').textContent = text
    el.addEventListener('animationend', () => drop(item))
    const item = add(el, panel, life + 0.2)
    // measured once it is on the page (katakana is twice as wide as the English it replaces), then kept inside
    // its panel and on the screen, its tail as near the speaker as that allows
    const w = el.offsetWidth
    const h = el.offsetHeight
    const right = Math.min(b.x + b.w, innerWidth) - w - 4
    const bottom = Math.min(b.y + b.h, innerHeight) - h - 4
    el.style.setProperty('--x', Math.max(Math.max(b.x, 0) + 4, Math.min(right, sx - w * 0.3)) + 'px')
    el.style.setProperty('--y', Math.max(Math.max(b.y, 0) + 4, Math.min(bottom, sy - h - size * 0.9)) + 'px')
    return item
  }

  // after the page is re-cut: everything on panels that are gone goes with them
  function repage() {
    const now = new Set(page.panels)
    for (const item of [...live]) if (!now.has(item.panel)) drop(item)
    if (narration && !live.has(narration)) narration = null
  }
  function update() {
    const t = performance.now()
    for (const item of [...live]) if (t > item.until) drop(item)
  }
  return { sfx, narrate, balloon, repage, update, reduced }
}
