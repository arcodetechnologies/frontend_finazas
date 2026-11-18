import { useCallback, useState } from 'react'

/** Una finalización tardía no debe desbloquear un formulario abierto después. */
export function useDialogForm(editor: { mode: string; formKey: number }) {
  const key = `${editor.mode}-${editor.formKey}`
  const [state, setState] = useState({ key, pending: false })
  const setPending = useCallback(
    (pending: boolean) => {
      setState((current) => (pending || current.key === key ? { key, pending } : current))
    },
    [key],
  )
  return [state.key === key && state.pending, setPending] as const
}
