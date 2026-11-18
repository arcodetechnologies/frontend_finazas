import { useAuth } from '../features/auth/hooks/useAuth'
import { ClientesDirectory } from '../features/clientes/components/ClientesDirectory'
import { ClienteDialog } from '../features/clientes/components/ClienteDialog'
import { useClientesDirectory } from '../features/clientes/hooks/useClientesDirectory'
import { useClienteEditor } from '../features/clientes/hooks/useClienteEditor'
import { Icon } from '../shared/ui/Icon'
import './ClientesPage.css'

export function ClientesPage() {
  const { session } = useAuth()
  const directory = useClientesDirectory(session?.accessToken ?? '')
  const editor = useClienteEditor(session?.accessToken ?? '', directory.refresh)

  return (
    <main className="dashboard-main clientes-main" id="main-content" tabIndex={-1}>
      <section className="clientes-heading" aria-labelledby="clientes-title">
        <div>
          <p className="eyebrow">GESTIÓN DEL NEGOCIO</p>
          <h1 id="clientes-title">Clientes</h1>
          <p>Un directorio claro para cada próximo trabajo.</p>
        </div>
        <button
          id="nuevo-cliente"
          className="button-primary"
          onClick={editor.newCliente}
          disabled={editor.isBusy}
        >
          + Nuevo cliente
        </button>
      </section>
      {editor.feedback && (
        <p className="success-message" role="status">
          <Icon name="check" size={17} />
          {editor.feedback}
        </p>
      )}
      <div className="clientes-workspace">
        <ClientesDirectory
          directory={directory}
          selectedId={editor.selected?.id}
          onSelect={editor.selectCliente}
          onEdit={editor.startEdit}
          onStatus={editor.requestStatus}
          onDelete={editor.requestDelete}
          isAdmin={session?.user.rol === 'Admin'}
          disabled={editor.isBusy}
        />
      </div>
      <ClienteDialog editor={editor} />
    </main>
  )
}
