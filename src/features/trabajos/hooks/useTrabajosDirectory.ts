import { useCallback, useEffect, useState } from 'react'
import { listarTrabajos } from '../api/trabajosApi'
import type { TrabajosPage } from '../types'

export function useTrabajosDirectory(token: string) {
  const [search, updateSearch] = useState('')
  const [estado, updateEstado] = useState('todos')
  const [tipoServicio, updateTipoServicio] = useState('todos')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<TrabajosPage | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const refresh = useCallback(() => setRevision((value) => value + 1), [])

  const setSearch = (value: string) => {
    updateSearch(value)
    setPage(1)
    setIsLoading(true)
  }
  const setEstado = (value: string) => {
    updateEstado(value)
    setPage(1)
    setIsLoading(true)
  }
  const setTipoServicio = (value: string) => {
    updateTipoServicio(value)
    setPage(1)
    setIsLoading(true)
  }

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(
      async () => {
        setIsLoading(true)
        setError('')
        try {
          const data = await listarTrabajos(token, {
            search,
            estado,
            tipoServicio,
            page,
            signal: controller.signal,
          })
          if (controller.signal.aborted) return
          const lastPage = Math.max(1, data.totalPages)
          if (page > lastPage) {
            setPage(lastPage)
            return
          }
          setResult(data)
        } catch (requestError) {
          if (!controller.signal.aborted)
            setError(
              requestError instanceof Error
                ? requestError.message
                : 'No se pudo cargar el directorio de trabajos.',
            )
        } finally {
          if (!controller.signal.aborted) setIsLoading(false)
        }
      },
      search ? 250 : 0,
    )
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [token, search, estado, tipoServicio, page, revision])

  return {
    search,
    estado,
    tipoServicio,
    page,
    result,
    isLoading,
    error,
    setSearch,
    setEstado,
    setTipoServicio,
    setPage,
    refresh,
    revision,
  }
}

export type TrabajosDirectoryState = ReturnType<typeof useTrabajosDirectory>
