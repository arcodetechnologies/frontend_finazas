import { useCallback, useEffect, useState } from 'react'

export function useRemoteData<T>(load: (signal: AbortSignal) => Promise<T>, delay = 0) {
  const [data, setData] = useState<T | null>(null)
  const [completed, setCompleted] = useState<{ load: typeof load; revision: number } | null>(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const reload = useCallback(() => setRevision((value) => value + 1), [])
  useEffect(() => {
    const controller = new AbortController()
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
  return { data, isLoading, error: isLoading ? '' : error, reload, revision }
}
