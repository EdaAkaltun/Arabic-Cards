// Draws the كروت logo (Modern Kufi) as the browser tab icon, in the current main/accent colours.
export async function drawFavicon(main: string, accent: string) {
  try {
    await document.fonts.load('700 40px "Reem Kufi"', 'كروت')
  } catch {
    return
  }
  const size = 64
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')
  if (!g) return
  g.fillStyle = '#141615'
  g.beginPath()
  g.roundRect(0, 0, size, size, 14)
  g.fill()
  g.font = '700 40px "Reem Kufi"'
  g.direction = 'rtl'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const w = g.measureText('كروت').width
  const scale = Math.min(1, 54 / w)
  g.translate(size / 2, size / 2 + 2)
  g.scale(scale, scale)
  const grad = g.createLinearGradient(-w / 2, -20, w / 2, 20)
  grad.addColorStop(0, main)
  grad.addColorStop(1, accent)
  g.fillStyle = grad
  g.shadowColor = main
  g.shadowBlur = 6
  g.fillText('كروت', 0, 0)
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.append(link)
  }
  link.type = 'image/png'
  link.href = c.toDataURL('image/png')
}
