import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export function useRemoteData<T>(load: (signal: AbortSignal) => Promise<T>, delay = 0) {
  const [data, setData] = useState<T | null>(null)
  const [completed, setCompleted] = useState<{ load: typeof load; revision: number } | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const activeRequest = useRef<AbortController | null>(null)
  const currentLoad = useRef({ load, revision })
  useLayoutEffect(() => {
    currentLoad.current = { load, revision }
  }, [load, revision])
  const reload = useCallback(() => setRevision((value) => value + 1), [])
  const replaceData = useCallback((value: T) => {
    // Una lectura iniciada antes de la mutación no debe restaurar importes anteriores.
    activeRequest.current?.abort()
    setData(value)
    setError('')
    setCompleted(currentLoad.current)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    activeRequest.current = controller
    const timer = window.setTimeout(async () => {
      setError('')
      try {
        const result = await load(controller.signal)
        if (!controller.signal.aborted) setData(result)
      } catch (error) {
        if (!controller.signal.aborted)
          setError(error instanceof Error ? error.message : 'No se pudo cargar la información.')
      } finally {
        if (!controller.signal.aborted) setCompleted({ load, revision })
      }
    }, delay)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [load, delay, revision])
  const isLoading = completed?.load !== load || completed.revision !== revision
  return { data, isLoading, error: isLoading ? '' : error, reload, revision, replaceData }
}
