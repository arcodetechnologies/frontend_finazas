import { useCallback, useEffect } from 'react'
import { apiRequest } from '../../../shared/api/httpClient'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
import { crearRegistro, editarRegistro, obtenerDetalle } from '../../finanzas/api/finanzasApi'
import {
  useFinancieroEditor,
  type DirectorioFinancieroState,
} from '../../finanzas/hooks/useFinancieroEditor'
import type { AbonarPrestamo, GuardarPrestamo, Prestamo } from '../types'
import { isDetallePrestamo } from '../types'

export function usePrestamoEditor(
  token: string,
  directory: DirectorioFinancieroState<Prestamo>,
  onSaved: () => void,
) {
  const editor = useFinancieroEditor<Prestamo>(() => {
    directory.reload()
    onSaved()
  })
  const selectedId = editor.selected?.id ?? ''
  const detalle = useRemoteData(
    useCallback(
      (signal: AbortSignal) =>
        selectedId
          ? obtenerDetalle(token, `/prestamos/${selectedId}`, isDetallePrestamo, signal)
          : Promise.resolve(null),
      [token, selectedId],
    ),
  )
  const recargarDetalle = detalle.reload
  useEffect(() => {
    if (editor.feedback) recargarDetalle()
  }, [editor.feedback, recargarDetalle])

  async function handleSave(data: GuardarPrestamo, operacionId: string) {
    const editing = editor.mode === 'edit' && editor.selected !== null
    await editor.run(
      async () => {
        if (editing) {
          await editarRegistro(token, '/prestamos', editor.selected!.id, data)
        } else {
          await crearRegistro(token, '/prestamos', { operacionId, ...data })
        }
      },
      editing
        ? 'Los datos del préstamo se actualizaron y la cuenta fue ajustada.'
        : 'Préstamo registrado; el dinero salió de la cuenta.',
      { requiresSelection: editing, throwOnError: true },
    )
  }

  async function handleAbonar(data: AbonarPrestamo, operacionId: string) {
    await editor.run(
      () =>
        apiRequest(`/prestamos/${editor.selected!.id}/abonos`, {
          accessToken: token,
          method: 'POST',
          body: { operacionId, ...data },
        }),
      'Abono registrado; el saldo y la cuenta se actualizaron.',
      { throwOnError: true },
    )
  }

  async function handleEstado(estado: 'Activo' | 'Pagado') {
    await editor.run(
      () =>
        apiRequest(`/prestamos/${editor.selected!.id}/estado`, {
          accessToken: token,
          method: 'PATCH',
          body: { estado },
        }),
      'Estado del préstamo actualizado.',
    )
  }

  async function handleCancelar(motivo: string) {
    await editor.run(
      () =>
        apiRequest(`/prestamos/${editor.selected!.id}/cancelar`, {
          accessToken: token,
          method: 'PATCH',
          body: { motivo },
        }),
      'Préstamo cancelado. El dinero entregado no se revierte automáticamente.',
    )
  }

  async function handleAnularAbono(abonoId: string, motivo: string) {
    await editor.run(
      () =>
        apiRequest(`/prestamos/${editor.selected!.id}/abonos/${abonoId}/anular`, {
          accessToken: token,
          method: 'PATCH',
          body: { motivo },
        }),
      'Abono anulado y saldo del préstamo recalculado.',
    )
  }

  return {
    ...editor,
    directory,
    detalle,
    newPrestamo: () => editor.open('create', null),
    selectPrestamo: (row: Prestamo) => editor.open('view', row),
    editPrestamo: (row: Prestamo) => editor.open('edit', row),
    requestAbono: (row: Prestamo) => editor.open('abono', row),
    requestEstado: (row: Prestamo) => editor.open('estado', row),
    requestCancelar: (row: Prestamo) => editor.open('cancelar', row),
    requestAnularAbono: (row: Prestamo) => editor.open('extra', row),
    handleSave,
    handleAbonar,
    handleEstado,
    handleCancelar,
    handleAnularAbono,
  }
}

export type PrestamoEditorState = ReturnType<typeof usePrestamoEditor>
