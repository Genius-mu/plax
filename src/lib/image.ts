import { portraitSvg, specimenDocument, specimenSelfie, type Person } from '../../server/src/db/specimen'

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

export { portraitSvg }
export const samplePerson: Person = {
  firstName: 'Sample',
  lastName: 'Person',
  country: 'NG',
  number: 'NG4820193',
  type: 'Sample ID',
  expiry: '2031-03-14',
  skin: '#8d5a3b',
  hair: '#1b1512',
  shirt: '#35618e',
}

/** A drawn stand-in so the sandbox can be tried without a real ID. */
export async function samplePhoto(kind: 'document' | 'selfie', name?: { first: string; last: string }) {
  const person = { ...samplePerson, ...(name && { firstName: name.first, lastName: name.last }) }
  const image = new Image()
  image.src = `data:image/svg+xml,${encodeURIComponent(kind === 'selfie' ? specimenSelfie(person) : specimenDocument(person))}`
  await image.decode()
  return toJpeg(image, image.width, image.height)
}
