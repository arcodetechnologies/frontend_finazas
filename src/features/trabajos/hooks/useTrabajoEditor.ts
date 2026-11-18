import { useCallback } from 'react'
import { useRecordEditor } from '../../../shared/hooks/useRecordEditor'
import {
  anularTrabajo,
  eliminarTrabajo,
  guardarTrabajo,
  obtenerSiguienteCodigo,
} from '../api/trabajosApi'
import { puedeAnularTrabajo, puedeEliminarTrabajo } from '../types'
import type { GuardarTrabajo, Trabajo } from '../types'
type EditorMode = 'closed' | 'create' | 'view' | 'edit' | 'annul' | 'delete'

export function useTrabajoEditor(token: string, onSaved: () => void) {
  const editor = useRecordEditor<Trabajo, EditorMode>(onSaved)
  const { mode, selected } = editor
  const sugerirCodigo = useCallback(
    async () => (await obtenerSiguienteCodigo(token)).codigoSugerido,
    [token],
  )
  async function handleSave(data: GuardarTrabajo) {
    const editing = mode === 'edit' && selected !== null
    await editor.run(
      async () => {
        editor.setSelected(await guardarTrabajo(token, data, editing ? selected.id : undefined))
      },
      editing ? 'Los datos del trabajo se actualizaron.' : 'Trabajo registrado correctamente.',
      { requiresSelection: editing, throwOnError: true },
    )
  }
  async function handleAnular(motivo: string) {
    if (!selected) return
    await editor.run(async () => {
      editor.setSelected(await anularTrabajo(token, selected.id, motivo.trim()))
    }, 'El trabajo quedó anulado y conserva todo su historial.')
  }
  async function handleDelete() {
    if (!selected) return
    await editor.run(async () => {
      await eliminarTrabajo(token, selected.id)
      editor.setSelected(null)
    }, 'Trabajo eliminado correctamente.')
  }
  return {
    ...editor,
    sugerirCodigo,
    newTrabajo: () => editor.open('create', null),
    selectTrabajo: (trabajo: Trabajo) => editor.open('view', trabajo),
    editTrabajo: (trabajo: Trabajo) => {
      if (trabajo.estado !== 'Anulado') editor.open('edit', trabajo)
    },
    openAnnul: (trabajo: Trabajo) => {
      if (puedeAnularTrabajo(trabajo)) editor.open('annul', trabajo)
    },
    openDelete: (trabajo: Trabajo) => {
      if (puedeEliminarTrabajo(trabajo)) editor.open('delete', trabajo)
    },
    handleSave,
    handleAnular,
    handleDelete,
  }
}
export type TrabajoEditorState = ReturnType<typeof useTrabajoEditor>
