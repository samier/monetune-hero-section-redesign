export type InkBox = { x: number; y: number; width: number; height: number }

/** Empty edge around the text, in pixels, for overhanging letters. */
const EDGE = 24

/** Where the text sits on the stage, with its empty edge. */
export function inkBox(source: HTMLElement, frame: DOMRect): InkBox {
  const range = document.createRange()
  range.selectNodeContents(source)
  const text = range.getBoundingClientRect()
  return {
    x: Math.floor(text.left - frame.left) - EDGE,
    y: Math.floor(text.top - frame.top) - EDGE,
    width: Math.ceil(text.width) + EDGE * 2,
    height: Math.ceil(text.height) + EDGE * 2,
  }
}

/**
 * Copies page text onto a canvas at exactly the place the browser laid it out,
 * so the shader can bend it. Goes letter by letter to keep kerning and tracking.
 */
export function printInk(canvas: HTMLCanvasElement, source: HTMLElement, frame: DOMRect, box: InkBox, density: number) {
  canvas.width = Math.max(1, Math.round(box.width * density))
  canvas.height = Math.max(1, Math.round(box.height * density))
  // Kept in normal memory, because the result is copied to a texture right away.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.scale(canvas.width / box.width, canvas.height / box.height)
  ctx.translate(-box.x, -box.y)
  ctx.textBaseline = 'alphabetic'
  const range = document.createRange()
  const walker = document.createTreeWalker(source, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    const style = getComputedStyle(node.parentElement!)
    ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    ctx.fillStyle = style.color
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ctx.measureText('x')
    let index = 0
    for (const letter of node.data) {
      range.setStart(node, index)
      range.setEnd(node, (index += letter.length))
      const box = range.getBoundingClientRect()
      if (!letter.trim() || !box.width) continue
      // The letter's box is as tall as the font, so the baseline sits one ascent down.
      const top = box.top - frame.top + (box.height - ascent - descent) / 2
      ctx.fillText(letter, box.left - frame.left, top + ascent)
    }
  }
}
