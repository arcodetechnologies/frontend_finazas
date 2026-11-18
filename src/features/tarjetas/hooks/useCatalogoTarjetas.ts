import { useCallback } from 'react'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
import { listarTarjetas } from '../api'

export function useCatalogoTarjetas(token: string) {
  return useRemoteData(useCallback((signal: AbortSignal) => listarTarjetas(token, signal), [token]))
}
export type CatalogoTarjetasState = ReturnType<typeof useCatalogoTarjetas>
