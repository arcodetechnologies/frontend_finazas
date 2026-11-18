import { useRecordEditor } from '../../../shared/hooks/useRecordEditor'
import type { useDirectorioFinanciero } from './useDirectorioFinanciero'
export type DirectorioFinancieroState<T> = ReturnType<typeof useDirectorioFinanciero<T>>
export type FinancieroMode =
  'closed' | 'create' | 'view' | 'edit' | 'anular' | 'cancelar' | 'abono' | 'estado' | 'extra'
export function useFinancieroEditor<T extends { id: string }>(onSaved: () => void) {
  return useRecordEditor<T, FinancieroMode>(onSaved)
}
export type FinancieroEditorState<T extends { id: string }> = ReturnType<
  typeof useFinancieroEditor<T>
>
