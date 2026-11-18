import { useState } from 'react'
import { apiRequest } from '../../../shared/api/httpClient'
import { anularRegistro, crearRegistro } from '../../finanzas/api/finanzasApi'
import { useCuentasFinancieras } from '../../finanzas/hooks/useCuentasFinancieras'
import {
  useFinancieroEditor,
  type DirectorioFinancieroState,
} from '../../finanzas/hooks/useFinancieroEditor'
import type { Deuda } from '../types'
import { formatearMoneda } from '../../../shared/format/colones'

export interface GuardarDeuda {
  fechaDeuda: string
  acreedor: string
  montoTotal: number
  descripcion: string | null
}

export interface PagarDeuda {
  cuentaId: string
  fechaAbono: string
  montoAbono: number
  nota: string | null
}

export function useDeudaEditor(
  token: string,
  directory: DirectorioFinancieroState<Deuda>,
  onSaved: () => void,
) {
  const cuentas = useCuentasFinancieras(token)
  const [abonoId, setAbonoId] = useState('')
  const editor = useFinancieroEditor<Deuda>(() => {
    directory.reload()
    cuentas.reload()
    onSaved()
  })

  async function handleCrear(data: GuardarDeuda, operacionId: string) {
    await editor.run(
      () => crearRegistro(token, '/deudas', { operacionId, ...data }),
      'Deuda registrada correctamente.',
      { requiresSelection: false, throwOnError: true },
    )
  }

  async function handlePagar(data: PagarDeuda, operacionId: string) {
    if (cuentas.isLoading || cuentas.error) {
      throw new Error(
        'Espera a que se actualicen las cuentas o reintenta cargarlas antes de pagar.',
      )
    }
    const cuenta = cuentas.data?.find((item) => item.id === data.cuentaId)
    if (!cuenta?.activa) throw new Error('Selecciona una cuenta activa para registrar el pago.')
    if (data.montoAbono > cuenta.saldoActual) {
      throw new Error(
        `La cuenta ${cuenta.nombreCuenta} solo tiene ${formatearMoneda(cuenta.saldoActual)} disponibles. Selecciona otra cuenta o registra un monto menor.`,
      )
    }
    try {
      await editor.run(
        () =>
          apiRequest(`/deudas/${editor.selected!.id}/abonos`, {
            accessToken: token,
            method: 'POST',
            body: { operacionId, ...data },
          }),
        'Pago registrado; la cuenta y la deuda se actualizaron.',
        { throwOnError: true },
      )
    } catch (error) {
      cuentas.reload()
      throw error
    }
  }

  async function handleAnular(motivo: string) {
    await editor.run(
      () => anularRegistro(token, `/deudas/${editor.selected!.id}`, motivo),
      'Deuda anulada. Su historial se conserva.',
    )
  }

  function requestAnularAbono(deuda: Deuda, pagoId: string) {
    setAbonoId(pagoId)
    editor.open('extra', deuda)
  }

  async function handleAnularAbono(motivo: string) {
    await editor.run(
      () => anularRegistro(token, `/deudas/abonos/${abonoId}`, motivo),
      'Pago anulado; el dinero volvió a la cuenta y la deuda se actualizó.',
    )
  }

  return {
    ...editor,
    directory,
    cuentas,
    abonoId,
    newDeuda: () => editor.open('create', null),
    selectDeuda: (deuda: Deuda) => editor.open('view', deuda),
    requestPago: (deuda: Deuda) => {
      cuentas.reload()
      editor.open('abono', deuda)
    },
    requestAnular: (deuda: Deuda) => editor.open('anular', deuda),
    requestAnularAbono,
    handleCrear,
    handlePagar,
    handleAnular,
    handleAnularAbono,
  }
}

export type DeudaEditorState = ReturnType<typeof useDeudaEditor>
