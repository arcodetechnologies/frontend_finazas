import { useCallback, useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { useRemoteData } from '../../shared/hooks/useRemoteData'
import { Modal } from '../../shared/ui/Modal'
import { obtenerPdf } from './descargarPdf'
import './VistaPreviaPdf.css'

async function abrirDocumento(blob: Blob, signal: AbortSignal): Promise<PDFDocumentProxy> {
  const [buffer, pdfjs] = await Promise.all([blob.arrayBuffer(), import('pdfjs-dist')])
  if (signal.aborted) throw new DOMException('Cancelado', 'AbortError')
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
    disableWorkerRendering: true,
  })
  const destroy = () => {
    void task.destroy().catch(() => undefined)
  }
  signal.addEventListener('abort', destroy, { once: true })
  try {
    return await task.promise
  } catch {
    signal.removeEventListener('abort', destroy)
    destroy()
    throw new Error('No se pudo mostrar el PDF. Inténtalo de nuevo.')
  }
}

function PaginaPdf({
  pdf,
  pagina,
  ancho,
  zoom,
}: {
  pdf: PDFDocumentProxy
  pagina: number
  ancho: number
  zoom: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [resultado, setResultado] = useState<{
    pdf: PDFDocumentProxy
    pagina: number
    ancho: number
    zoom: number
    texto: string
    error: string
  } | null>(null)
  const actual =
    resultado?.pdf === pdf &&
    resultado.pagina === pagina &&
    resultado.ancho === ancho &&
    resultado.zoom === zoom
      ? resultado
      : null
  const cargando = !actual
  useEffect(() => {
    if (!canvas.current || ancho <= 0) return
    const target = canvas.current
    let active = true
    let task: RenderTask | undefined
    void (async () => {
      try {
        const page = await pdf.getPage(pagina)
        if (!active) return
        const base = page.getViewport({ scale: 1 })
        const width = Math.floor(ancho * zoom)
        const scale = width / base.width
        // Limita la memoria del lienzo incluso al ampliar documentos largos.
        const ratio = Math.min(
          window.devicePixelRatio || 1,
          2,
          Math.sqrt(8_000_000 / (width * base.height * scale)),
        )
        const viewport = page.getViewport({ scale: scale * ratio })
        target.width = Math.floor(viewport.width)
        target.height = Math.floor(viewport.height)
        target.style.width = `${width}px`
        target.style.height = `${Math.floor(base.height * scale)}px`
        task = page.render({ canvas: target, viewport })
        const [, content] = await Promise.all([task.promise, page.getTextContent()])
        if (active)
          setResultado({
            pdf,
            pagina,
            ancho,
            zoom,
            texto: content.items.map((item) => ('str' in item ? item.str : '')).join('\n'),
            error: '',
          })
      } catch {
        if (active)
          setResultado({
            pdf,
            pagina,
            ancho,
            zoom,
            texto: '',
            error: 'No se pudo mostrar esta página del PDF.',
          })
      }
    })()
    return () => {
      active = false
      task?.cancel()
    }
  }, [pdf, pagina, ancho, zoom])
  return (
    <div className="pdf-preview-page" aria-busy={cargando}>
      {cargando && <p role="status">Mostrando página…</p>}
      {actual?.error && <p role="alert">{actual.error}</p>}
      <canvas
        key={`${pagina}-${ancho}-${zoom}`}
        ref={canvas}
        role="img"
        aria-label={`Página ${pagina} del reporte PDF`}
      />
      {actual && !actual.error && (
        <div className="sr-only" role="region" aria-label="Texto de la página del PDF">
          {actual.texto}
        </div>
      )}
    </div>
  )
}

function DocumentoPdf({ blob }: { blob: Blob }) {
  const load = useCallback((signal: AbortSignal) => abrirDocumento(blob, signal), [blob])
  const document = useRemoteData(load)
  const [pagina, setPagina] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [ancho, setAncho] = useState(0)
  const paper = useRef<HTMLDivElement>(null)
  const pdf = document.data
  useEffect(() => {
    const element = paper.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => setAncho(Math.floor(entry.contentRect.width)))
    observer.observe(element)
    return () => observer.disconnect()
  }, [document.isLoading, document.error])
  if (document.isLoading) return <p role="status">Preparando vista previa…</p>
  if (document.error || !pdf)
    return (
      <p role="alert">
        {document.error || 'No se pudo leer el PDF.'}{' '}
        <button type="button" className="text-button" onClick={document.reload}>
          Reintentar vista previa
        </button>
      </p>
    )
  return (
    <>
      <div className="pdf-preview-controls">
        <div className="pdf-preview-pagination">
          <button
            type="button"
            className="button-secondary"
            aria-label="Página anterior del PDF"
            disabled={pagina <= 1}
            onClick={() => setPagina((n) => n - 1)}
          >
            ←
          </button>
          <span aria-live="polite">
            Página {pagina} de {pdf.numPages}
          </span>
          <button
            type="button"
            className="button-secondary"
            aria-label="Página siguiente del PDF"
            disabled={pagina >= pdf.numPages}
            onClick={() => setPagina((n) => n + 1)}
          >
            →
          </button>
        </div>
        <div className="pdf-preview-zoom">
          <button
            type="button"
            className="button-secondary"
            aria-label="Reducir zoom del PDF"
            disabled={zoom <= 0.5}
            onClick={() => setZoom((n) => n - 0.25)}
          >
            −
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="button-secondary"
            aria-label="Aumentar zoom del PDF"
            disabled={zoom >= 2.5}
            onClick={() => setZoom((n) => n + 0.25)}
          >
            +
          </button>
          <button type="button" className="button-secondary" onClick={() => setZoom(1)}>
            Ajustar al ancho
          </button>
        </div>
      </div>
      <div
        className="pdf-preview-paper"
        ref={paper}
        tabIndex={0}
        role="region"
        aria-label="Páginas del reporte PDF"
      >
        <PaginaPdf pdf={pdf} pagina={pagina} ancho={ancho} zoom={zoom} />
      </div>
    </>
  )
}

export function VistaPreviaPdf({
  token,
  path,
  onClose,
}: {
  token: string
  path: string
  onClose: () => void
}) {
  const load = useCallback((signal: AbortSignal) => obtenerPdf(token, path, signal), [token, path])
  const remote = useRemoteData(load)
  return (
    <Modal
      title="Vista previa del reporte PDF"
      description="Reporte con los filtros seleccionados."
      size="wide"
      className="pdf-preview-modal"
      onClose={onClose}
      returnFocusId="visualizar-reporte-pdf"
    >
      <div className="pdf-preview">
        {remote.isLoading ? (
          <p role="status">Generando vista previa…</p>
        ) : remote.error ? (
          <p role="alert">
            {remote.error}{' '}
            <button type="button" className="text-button" onClick={remote.reload}>
              Reintentar vista previa
            </button>
          </p>
        ) : remote.data ? (
          <DocumentoPdf blob={remote.data} />
        ) : null}
      </div>
      <div className="form-actions pdf-preview-actions">
        <button type="button" className="button-secondary" onClick={onClose}>
          Cerrar vista previa
        </button>
      </div>
    </Modal>
  )
}
