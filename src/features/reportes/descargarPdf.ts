import { apiRequest } from '../../shared/api/httpClient'
export async function obtenerPdf(token: string, path: string, signal?: AbortSignal): Promise<Blob> {
  const body = await apiRequest(path, { accessToken: token, responseType: 'blob', signal })
  if (!(body instanceof Blob) || !body.type.includes('application/pdf'))
    throw new Error('El servidor no devolvió un PDF válido.')
  return body
}
export async function descargarPdf(token: string, path: string, nombre: string) {
  const body = await obtenerPdf(token, path)
  const url = URL.createObjectURL(body)
  const link = document.createElement('a')
  link.href = url
  link.download = nombre
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10000)
}
