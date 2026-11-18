import { useRef, useState } from 'react'

interface RunOptions {
  requiresSelection?: boolean
  throwOnError?: boolean
  onError?: (error: unknown) => void
}

/** Ciclo de edición único: selección, exclusión de doble envío, errores y cierre. */
export function useRecordEditor<T extends { id: string }, Mode extends string>(
  onSaved: () => void,
) {
  const [selected, setSelected] = useState<T | null>(null)
  const [mode, setMode] = useState<Mode | 'closed'>('closed')
  const [formKey, setFormKey] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const busy = useRef(false)
  function open(nextMode: Mode, row: T | null) {
    if (busy.current) return false
    setSelected(row)
    setMode(nextMode)
    setError('')
    setFeedback('')
    setFormKey((key) => key + 1)
    return true
  }
  function close() {
    if (!busy.current) setMode('closed')
  }
  async function run(
    action: () => Promise<unknown>,
    message: string,
    { requiresSelection = true, throwOnError = false, onError }: RunOptions = {},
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
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo completar la acción.')
      onError?.(failure)
      if (throwOnError) throw failure
    } finally {
      busy.current = false
      setIsBusy(false)
    }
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
    clearFeedback: () => setFeedback(''),
  }
}
