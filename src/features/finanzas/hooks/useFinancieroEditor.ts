import { useRef, useState } from 'react'
import type { useDirectorioFinanciero } from './useDirectorioFinanciero'

export type DirectorioFinancieroState<T> = ReturnType<typeof useDirectorioFinanciero<T>>

export type FinancieroMode =
  'closed' | 'create' | 'view' | 'edit' | 'anular' | 'cancelar' | 'abono' | 'estado' | 'extra'

/** Estado y control de modal compartidos por los editores financieros. */
export function useFinancieroEditor<T extends { id: string }>(onSaved: () => void) {
  const [selected, setSelected] = useState<T | null>(null)
  const [mode, setMode] = useState<FinancieroMode>('closed')
  const [formKey, setFormKey] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const busy = useRef(false)

  function open(nextMode: FinancieroMode, row: T | null) {
    if (busy.current) return
    setSelected(row)
    setMode(nextMode)
    setError('')
    setFeedback('')
    setFormKey((key) => key + 1)
  }
  function close() {
    if (!busy.current) setMode('closed')
  }
  async function run(
    action: () => Promise<unknown>,
    message: string,
    {
      requiresSelection = true,
      throwOnError = false,
    }: {
      requiresSelection?: boolean
      throwOnError?: boolean
    } = {},
  ) {
    if (busy.current || (requiresSelection && !selected)) return
    busy.current = true
    setIsBusy(true)
    setError('')
    try {
      await action()
      setMode('closed')
      setFeedback(message)
      onSaved()
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'No se pudo completar la acción.',
      )
      // Los formularios muestran el rechazo y conservan el borrador; las confirmaciones usan editor.error.
      if (throwOnError) throw requestError
    } finally {
      busy.current = false
      setIsBusy(false)
    }
  }
  function clearFeedback() {
    setFeedback('')
  }

  return {
    selected,
    mode,
    formKey,
    feedback,
    error,
    isBusy,
    open,
    close,
    run,
    setSelected,
    setError,
    clearFeedback,
  }
}

export type FinancieroEditorState<T extends { id: string }> = ReturnType<
  typeof useFinancieroEditor<T>
>
