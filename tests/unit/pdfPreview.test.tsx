import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { apiRequest } from '../../src/shared/api/httpClient'
import { VistaPreviaPdf } from '../../src/features/reportes/VistaPreviaPdf'

vi.mock('../../src/shared/api/httpClient', () => ({ apiRequest: vi.fn() }))
const fake = vi.hoisted(() => ({
  destroy: vi.fn(),
  getDocument: vi.fn(),
  getPage: vi.fn(),
  cancel: vi.fn(),
}))
vi.mock('pdfjs-dist', () => ({ GlobalWorkerOptions: {}, getDocument: fake.getDocument }))

function pdfBlob() {
  const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' })
  Object.defineProperty(blob, 'arrayBuffer', {
    value: () => Promise.resolve(new Uint8Array([37, 80, 68, 70]).buffer),
  })
  return blob
}
beforeEach(() => {
  vi.mocked(apiRequest).mockReset().mockResolvedValue(pdfBlob())
  fake.destroy.mockReset().mockResolvedValue(undefined)
  fake.cancel.mockReset()
  fake.getPage.mockReset().mockImplementation(async (pagina: number) => ({
    getViewport: ({ scale }: { scale: number }) => ({ width: 595 * scale, height: 842 * scale }),
    render: () => ({ promise: Promise.resolve(), cancel: fake.cancel }),
    getTextContent: async () => ({ items: [{ str: `Contenido de página ${pagina}` }] }),
  }))
  fake.getDocument.mockReset().mockReturnValue({
    promise: Promise.resolve({ numPages: 2, getPage: fake.getPage }),
    destroy: fake.destroy,
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      callback: (entries: { contentRect: { width: number } }[]) => void
      constructor(callback: (entries: { contentRect: { width: number } }[]) => void) {
        this.callback = callback
      }
      observe() {
        queueMicrotask(() => this.callback([{ contentRect: { width: 800 } }]))
      }
      disconnect() {}
    },
  )
})
afterEach(() => vi.unstubAllGlobals())

it('usa los mismos filtros del PDF y cambia de página sin descargar ni consultar de nuevo', async () => {
  const user = userEvent.setup()
  const view = render(
    <VistaPreviaPdf
      token="token"
      path="/reportes/trabajos.pdf?clienteId=cliente&soloConSaldo=true"
      onClose={vi.fn()}
    />,
  )
  expect(await screen.findByText('Contenido de página 1')).toBeInTheDocument()
  expect(apiRequest).toHaveBeenCalledExactlyOnceWith(
    '/reportes/trabajos.pdf?clienteId=cliente&soloConSaldo=true',
    expect.objectContaining({
      accessToken: 'token',
      responseType: 'blob',
      signal: expect.any(AbortSignal),
    }),
  )
  await user.click(screen.getByRole('button', { name: 'Página siguiente del PDF' }))
  expect(await screen.findByText('Contenido de página 2')).toBeInTheDocument()
  expect(apiRequest).toHaveBeenCalledOnce()
  expect(document.querySelector('a[download]')).toBeNull()
  view.unmount()
  await waitFor(() => expect(fake.destroy).toHaveBeenCalledOnce())
})

it('muestra el error de un PDF inválido y permite volver a solicitarlo', async () => {
  vi.mocked(apiRequest).mockResolvedValueOnce(new Blob(['error'], { type: 'text/html' }))
  const user = userEvent.setup()
  render(
    <VistaPreviaPdf token="token" path="/reportes/trabajos.pdf?estado=Pagado" onClose={vi.fn()} />,
  )
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'El servidor no devolvió un PDF válido',
  )
  await user.click(screen.getByRole('button', { name: 'Reintentar vista previa' }))
  expect(await screen.findByText('Contenido de página 1')).toBeInTheDocument()
  expect(apiRequest).toHaveBeenCalledTimes(2)
})

it('aborta la solicitud cuando se cierra el modal mientras se genera el documento', async () => {
  vi.mocked(apiRequest).mockReturnValue(new Promise(() => undefined))
  const view = render(
    <VistaPreviaPdf token="token" path="/reportes/trabajos.pdf" onClose={vi.fn()} />,
  )
  await waitFor(() => expect(apiRequest).toHaveBeenCalledOnce())
  const signal = vi.mocked(apiRequest).mock.calls[0][1]!.signal!
  view.unmount()
  expect(signal.aborted).toBe(true)
})
