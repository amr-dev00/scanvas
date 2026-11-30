import { api } from './api'
import type { UploadView } from './codes'

const MB = 1024 * 1024
const TYPES = { pdf: ['application/pdf'], image: ['image/png', 'image/jpeg', 'image/webp'] }
const MAX = { pdf: 10 * MB, image: 3 * MB }

export type FileProblem = 'type' | 'size'

/** An early, friendly check; the server decides from the file's contents. */
export function checkFile(file: Blob, accept: 'pdf' | 'image'): FileProblem | null {
  if (!TYPES[accept].includes(file.type)) return 'type'
  return file.size > MAX[accept] ? 'size' : null
}

export async function uploadFile(kind: 'pdf' | 'image' | 'logo', file: Blob): Promise<UploadView> {
  const form = new FormData()
  // multer reads fields in order: kind must come before the file
  form.append('kind', kind)
  form.append('file', file)
  return (await api<{ upload: UploadView }>('/uploads', { method: 'POST', body: form })).upload
}
