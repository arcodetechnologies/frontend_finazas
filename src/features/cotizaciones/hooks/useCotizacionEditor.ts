import { apiRequest } from '../../../shared/api/httpClient'
import {
  useFinancieroEditor,
  type DirectorioFinancieroState,
} from '../../finanzas/hooks/useFinancieroEditor'
import type { Cotizacion } from '../types'

export interface ItemCotizacionNuevo {
  equipo: string
  descripcion: string | null
  cantidadHoras: number
  tarifaPorHora: number
}

export interface GuardarCotizacion {
  operacionId: string
  clienteId: string
  fecha: string
  validezDias: number
  porcentajeIva: number
  notasInternas: string | null
  terminosCondiciones: string | null
  items: ItemCotizacionNuevo[]
}

export function useCotizacionEditor(
  token: string,
  directory: DirectorioFinancieroState<Cotizacion>,
  onSaved: () => void,
) {
  const editor = useFinancieroEditor<Cotizacion>(() => {
    directory.reload()
    onSaved()
  })

  async function handleSave(data: GuardarCotizacion) {
    await editor.run(
      () =>
        apiRequest('/cotizaciones', {
          accessToken: token,
          method: 'POST',
          body: data,
        }),
      'Cotización creada correctamente.',
      { requiresSelection: false, throwOnError: true },
    )
  }

  return {
    ...editor,
    directory,
    newCotizacion: () => editor.open('create', null),
    selectCotizacion: (cotizacion: Cotizacion) => editor.open('view', cotizacion),
    handleSave,
  }
}

export type CotizacionEditorState = ReturnType<typeof useCotizacionEditor>
