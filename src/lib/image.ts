const MAX_SIDE = 1600

function toJpeg(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

/** Shrinks a phone photo from several MB to a few hundred KB before upload. */
export async function readPhoto(file: File) {
  const bitmap = await createImageBitmap(file)
  return toJpeg(bitmap, bitmap.width, bitmap.height)
}

export const captureFrame = (video: HTMLVideoElement) => toJpeg(video, video.videoWidth, video.videoHeight)

function drawFace(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const ellipse = (color: string, cx: number, cy: number, rx: number, ry: number, from = 0, to = Math.PI * 2) => {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x + cx * s, y + cy * s, rx * s, ry * s, 0, from, to)
    c.fill()
  }
  ellipse('#35618e', 50, 122, 38, 36, Math.PI, 0)
  c.fillStyle = '#8d5a3b'
  c.fillRect(x + 41 * s, y + 66 * s, 18 * s, 24 * s)
  ellipse('#1b1512', 50, 42, 24, 28)
  ellipse('#8d5a3b', 50, 50, 20, 25)
  ellipse('#14141c', 42, 48, 2, 2)
  ellipse('#14141c', 58, 48, 2, 2)
}

/** A drawn stand-in so the sandbox can be tried without a real ID. */
export function samplePhoto(kind: 'document' | 'selfie', name = 'Sample Person') {
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d')!
  if (kind === 'selfie') {
    canvas.width = 800
    canvas.height = 960
    c.fillStyle = '#a9b7b4'
    c.fillRect(0, 0, 800, 960)
    drawFace(c, 0, 0, 8)
  } else {
    canvas.width = 1080
    canvas.height = 680
    c.fillStyle = '#dfe8f1'
    c.fillRect(0, 0, 1080, 680)
    c.fillStyle = '#1f4468'
    c.fillRect(0, 0, 1080, 104)
    c.fillStyle = '#c4d3e1'
    c.fillRect(48, 152, 320, 384)
    drawFace(c, 48, 152, 3.2)
    c.fillStyle = '#fff'
    c.font = '600 38px Arial'
    c.fillText('Sample ID', 48, 66)
    c.fillStyle = '#17233b'
    c.font = '600 44px Arial'
    c.fillText(name, 424, 220, 600)
    c.fillStyle = '#6c7a90'
    c.font = '30px Arial'
    c.fillText('SPECIMEN - NOT A REAL DOCUMENT', 48, 630)
  }
  return canvas.toDataURL('image/jpeg', 0.85)
}
