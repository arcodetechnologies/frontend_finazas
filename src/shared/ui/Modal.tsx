import { useId, useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icon'
import './Modal.css'

/** Mount while open. Native dialog traps focus and makes the rest of the page inert. */
export function Modal({
  title,
  description,
  children,
  onClose,
  busy = false,
  contentKey,
  returnFocusId,
  size = 'default',
  className = '',
}: {
  title: string
  description?: string
  children: ReactNode
  onClose: () => void
  busy?: boolean
  contentKey?: string
  returnFocusId?: string
  size?: 'default' | 'wide'
  className?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useLayoutEffect(() => {
    const element = dialog.current!
    const trigger = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    element.showModal()
    return () => {
      element.close()
      document.body.style.overflow = previousOverflow
      const fallback = returnFocusId ? document.getElementById(returnFocusId) : null
      const target =
        trigger instanceof HTMLElement && trigger.isConnected && !trigger.matches(':disabled')
          ? trigger
          : fallback
      target?.focus()
    }
  }, [returnFocusId])

  useLayoutEffect(() => {
    dialog.current?.querySelector<HTMLElement>('[data-modal-autofocus]:not(:disabled)')?.focus()
    dialog.current?.querySelector<HTMLElement>('.app-modal-content')?.scrollTo?.(0, 0)
  }, [contentKey])

  return (
    <dialog
      ref={dialog}
      className={`app-modal${size === 'wide' ? ' app-modal-wide' : ''} ${className}`.trim()}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.stopPropagation()
        event.preventDefault()
        if (!busy) onClose()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        event.stopPropagation()
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not(:disabled), a[href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((element) => element.getClientRects().length > 0)
        const first = controls[0]
        const last = controls.at(-1)
        if (!first || !last) {
          event.preventDefault()
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }}
    >
      <header className="app-modal-heading">
        <div>
          <h2 id={titleId}>{title}</h2>
          {description && <p id={descriptionId}>{description}</p>}
        </div>
        <button
          type="button"
          className="app-modal-close"
          aria-label="Cerrar ventana"
          onClick={onClose}
          disabled={busy}
        >
          <Icon name="close" />
        </button>
      </header>
      <div className="app-modal-content">{children}</div>
    </dialog>
  )
}
