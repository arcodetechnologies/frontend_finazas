import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
export function OperacionForm({
  children,
  onSubmit,
  label,
  hint,
  onPendingChange,
  cancelLabel,
  onCancel,
}: {
  children: ReactNode
  onSubmit: (data: FormData, operacionId: string) => Promise<void>
  label: string
  hint?: string
  onPendingChange?: (pending: boolean) => void
  cancelLabel?: string
  onCancel?: () => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const errorElement = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (error) {
      errorElement.current?.focus()
      errorElement.current?.scrollIntoView?.({ block: 'center' })
    }
  }, [error])
  const busy = useRef(false)
  const intento = useRef({ fingerprint: '', id: '' })
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy.current) return
    const data = new FormData(e.currentTarget)
    const fingerprint = JSON.stringify(Array.from(data.entries()))
    if (intento.current.fingerprint !== fingerprint)
      intento.current = { fingerprint, id: crypto.randomUUID() }
    busy.current = true
    setPending(true)
    onPendingChange?.(true)
    setError('')
    try {
      await onSubmit(data, intento.current.id)
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo guardar. Inténtalo nuevamente.')
    } finally {
      busy.current = false
      setPending(false)
      onPendingChange?.(false)
    }
  }
  return (
    <form className="operation-form" onSubmit={(e) => void submit(e)} aria-busy={pending}>
      <fieldset disabled={pending}>{children}</fieldset>
      {hint && <p className="gestion-hint">{hint}</p>}
      {error && (
        <p ref={errorElement} className="form-error" role="alert" tabIndex={-1}>
          {error}
        </p>
      )}
      <div className="form-actions">
        {onCancel && (
          <button type="button" className="button-secondary" onClick={onCancel} disabled={pending}>
            {cancelLabel ?? 'Cancelar'}
          </button>
        )}
        <button className="button-primary" disabled={pending}>
          {pending ? 'Guardando…' : label}
        </button>
      </div>
    </form>
  )
}
