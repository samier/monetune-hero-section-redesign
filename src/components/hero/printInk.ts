/**
 * Copies page text onto a canvas at exactly the place the browser laid it out,
 * so the shader can bend it. Goes letter by letter to keep kerning and tracking.
 */
export function printInk(canvas: HTMLCanvasElement, source: HTMLElement, frame: DOMRect, density: number) {
  canvas.width = Math.max(1, Math.round(frame.width * density))
  canvas.height = Math.max(1, Math.round(frame.height * density))
  const ctx = canvas.getContext('2d')!
  ctx.scale(canvas.width / frame.width, canvas.height / frame.height)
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
