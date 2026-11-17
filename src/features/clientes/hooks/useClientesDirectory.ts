import { useCallback, useEffect, useState } from 'react'
import { listarClientes } from '../api/clientesApi'
import type { ClientesPage } from '../types'

export function useClientesDirectory(token: string) {
  const [search, updateSearch] = useState('')
  const [estado, updateEstado] = useState('activos')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<ClientesPage | null>(null)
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

  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(
      async () => {
        setIsLoading(true)
        setError('')
        try {
          const data = await listarClientes(token, {
            search,
            estado,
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
                : 'No se pudo cargar el directorio.',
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
  }, [token, search, estado, page, revision])

  return { search, estado, page, result, isLoading, error, setSearch, setEstado, setPage, refresh }
}

export type ClientesDirectoryState = ReturnType<typeof useClientesDirectory>
