import { useCallback, useEffect, useRef, useState } from 'react'
import { listarClientes } from '../../clientes/api/clientesApi'
import type { Cliente } from '../../clientes/types'
import { crearCuenta, listarCuentas } from '../api/trabajosApi'
import type { Cuenta } from '../types'

export function useTrabajoCatalogos(token: string) {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [cuentas, setCuentas] = useState<Cuenta[]>([])
  const [clientesTruncados, setClientesTruncados] = useState(false)
  const [isLoadingClientes, setIsLoadingClientes] = useState(true)
  const [isLoadingCuentas, setIsLoadingCuentas] = useState(true)
  const [errorClientes, setErrorClientes] = useState('')
  const [errorCuentas, setErrorCuentas] = useState('')
  const [busquedaClientes, updateBusquedaClientes] = useState('')
  const [revision, setRevision] = useState(0)
  const creating = useRef(false)

  const reload = useCallback(() => setRevision((value) => value + 1), [])
  const setBusquedaClientes = useCallback((search: string) => {
    updateBusquedaClientes(search)
    setIsLoadingClientes(true)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setIsLoadingClientes(true)
      setErrorClientes('')
      try {
        const clientesPage = await listarClientes(token, {
          search: busquedaClientes,
          estado: 'activos',
          page: 1,
          pageSize: 100,
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        setClientes(clientesPage.items)
        setClientesTruncados(clientesPage.totalCount > clientesPage.items.length)
      } catch (requestError) {
        if (!controller.signal.aborted)
          setErrorClientes(
            requestError instanceof Error
              ? requestError.message
              : 'No se pudieron cargar los clientes.',
          )
      } finally {
        if (!controller.signal.aborted) setIsLoadingClientes(false)
      }
    }
    const timer = window.setTimeout(
      () => {
        void load()
      },
      busquedaClientes ? 250 : 0,
    )
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [token, revision, busquedaClientes])

  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setIsLoadingCuentas(true)
      setErrorCuentas('')
      try {
        const items = await listarCuentas(token, { activa: true, signal: controller.signal })
        if (!controller.signal.aborted) setCuentas(items)
      } catch (error) {
        if (!controller.signal.aborted)
          setErrorCuentas(
            error instanceof Error ? error.message : 'No se pudieron cargar las cuentas.',
          )
      } finally {
        if (!controller.signal.aborted) setIsLoadingCuentas(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [token, revision])

  const agregarCuenta = useCallback(
    async (nombreCuenta: string) => {
      if (creating.current) throw new Error('La cuenta se está creando.')
      creating.current = true
      try {
        const cuenta = await crearCuenta(token, nombreCuenta)
        setCuentas((current) =>
          [...current, cuenta].sort((a, b) => a.nombreCuenta.localeCompare(b.nombreCuenta)),
        )
        return cuenta
      } finally {
        creating.current = false
      }
    },
    [token],
  )

  return {
    clientes,
    cuentas,
    clientesTruncados,
    busquedaClientes,
    setBusquedaClientes,
    isLoading: isLoadingClientes || isLoadingCuentas,
    error: errorClientes || errorCuentas,
    reload,
    agregarCuenta,
  }
}

export type TrabajoCatalogosState = ReturnType<typeof useTrabajoCatalogos>
