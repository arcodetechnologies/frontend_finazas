import { Modal } from './Modal'

type ModalProps = Parameters<typeof Modal>[0]
interface Editor {
  mode: string
  formKey: number
  isBusy: boolean
  close: () => void
}
type Props = Omit<ModalProps, 'contentKey' | 'busy' | 'onClose'> & {
  editor: Editor
  busy?: boolean
  onClose?: () => void
}

/** Marco común; cada módulo conserva sus campos, permisos y confirmaciones. */
export function EditorModal({ editor, busy = false, onClose = editor.close, ...props }: Props) {
  return (
    <Modal
      {...props}
      busy={editor.isBusy || busy}
      onClose={onClose}
      contentKey={`${editor.mode}-${editor.formKey}`}
    />
  )
}
