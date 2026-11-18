import { useState } from 'react'
import { cambiarEstadoCuenta, guardarCuenta } from '../api/cuentasApi'
import { useFinancieroEditor } from '../../finanzas/hooks/useFinancieroEditor'
import type { Cuenta, TipoCuenta } from '../types'
import type { useCuentasDirectory } from './useCuentasDirectory'

type CuentasDirectory = ReturnType<typeof useCuentasDirectory>

export function useCuentaEditor(token: string, directory: CuentasDirectory, onSaved: () => void) {
  const [revision, setRevision] = useState(0)
  const editor = useFinancieroEditor<Cuenta>(() => {
    directory.reload()
    setRevision((value) => value + 1)
    onSaved()
  })

  async function handleSave(nombre: string, montoInicial?: number, tipoCuenta?: TipoCuenta) {
    const editing = editor.mode === 'edit' && editor.selected !== null
    await editor.run(
      async () => {
        const cuenta = await guardarCuenta(
          token,
          nombre,
          editing ? editor.selected!.id : undefined,
          montoInicial,
          tipoCuenta,
        )
        editor.setSelected(cuenta)
      },
      editing ? 'Cuenta actualizada.' : 'Cuenta creada correctamente.',
      { requiresSelection: editing, throwOnError: true },
    )
  }

  async function handleEstado() {
    const cuenta = editor.selected!
    await editor.run(
      async () => {
        const actualizada = await cambiarEstadoCuenta(token, cuenta.id, !cuenta.activa)
        editor.setSelected(actualizada)
      },
      cuenta.activa ? 'Cuenta desactivada. Su historial se conserva.' : 'Cuenta activada.',
    )
  }

  return {
    ...editor,
    directory,
    revision,
    newCuenta: () => editor.open('create', null),
    selectCuenta: (cuenta: Cuenta) => editor.open('view', cuenta),
    editCuenta: (cuenta: Cuenta) => editor.open('edit', cuenta),
    requestEstado: (cuenta: Cuenta) => editor.open('estado', cuenta),
    handleSave,
    handleEstado,
  }
}

export type CuentaEditorState = ReturnType<typeof useCuentaEditor>
