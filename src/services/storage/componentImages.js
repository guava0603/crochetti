import { getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage'
import { v4 as uuidv4 } from '@lukeed/uuid'
import { storage } from '@/firebaseConfig'

// The file is uploaded as picked, never compressed. 10 MB fits any iPhone screenshot (a full-screen
// PNG on the largest iPhone is about 3–7 MB) and ordinary camera photos, while keeping out huge files.
export const COMPONENT_IMAGE_MAX_MB = 10
export const COMPONENT_IMAGE_MAX_BYTES = COMPONENT_IMAGE_MAX_MB * 1024 * 1024

/**
 * Upload a part's 以圖片替代 picture right away (storage.rules: component-images/{componentId}/…,
 * any signed-in user, images up to 10 MB) and return its download URL. Uploading on pick keeps
 * drafts, create and edit saves plain: they only store the URL.
 */
export async function uploadComponentTableImage(componentId, file) {
  const id = String(componentId || '').trim()
  if (!id) throw new Error('uploadComponentTableImage: missing componentId')
  if (!(file instanceof Blob)) throw new Error('uploadComponentTableImage: missing file')
  if (Number.isFinite(file.size) && file.size > COMPONENT_IMAGE_MAX_BYTES) {
    const error = new Error('file too large')
    error.code = 'file-too-large'
    throw error
  }

  const contentType = file.type || 'image/jpeg'
  const ext = String(contentType).split('/')[1] || 'jpg'
  const objRef = storageRef(storage, `component-images/${id}/${uuidv4()}.${ext}`)
  await uploadBytes(objRef, file, { contentType })
  return getDownloadURL(objRef)
}
