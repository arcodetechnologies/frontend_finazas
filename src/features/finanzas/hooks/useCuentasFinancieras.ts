import { useCallback } from 'react'
import { listarCuentas } from '../../cuentas/api/cuentasApi'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
export function useCuentasFinancieras(token: string) {
  return useRemoteData(
    useCallback((signal: AbortSignal) => listarCuentas(token, { signal }), [token]),
  )
}
