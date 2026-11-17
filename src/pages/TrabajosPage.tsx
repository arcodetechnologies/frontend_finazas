import { useAuth } from '../features/auth/hooks/useAuth'
import { TrabajosDirectory } from '../features/trabajos/components/TrabajosDirectory'
import { TrabajoPanel } from '../features/trabajos/components/TrabajoPanel'
import { useTrabajoCatalogos } from '../features/trabajos/hooks/useTrabajoCatalogos'
import { useTrabajoEditor } from '../features/trabajos/hooks/useTrabajoEditor'
import { useTrabajosDirectory } from '../features/trabajos/hooks/useTrabajosDirectory'
import { Icon } from '../shared/ui/Icon'
import './TrabajosPage.css'

export function TrabajosPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const directory = useTrabajosDirectory(token)
  const catalogos = useTrabajoCatalogos(token)
  const editor = useTrabajoEditor(token, directory.refresh)

  return (
    <main className="dashboard-main trabajos-main" id="main-content" tabIndex={-1}>
      <section className="trabajos-heading" aria-labelledby="trabajos-title">
        <div>
          <p className="eyebrow">GESTIÓN DEL NEGOCIO</p>
          <h1 id="trabajos-title">Trabajos</h1>
          <p>Servicios, horas y saldos, siempre bajo control.</p>
        </div>
        <button className="button-primary" onClick={editor.newTrabajo} disabled={editor.isBusy}>
          + Nuevo trabajo
        </button>
      </section>
      {editor.feedback && (
        <p className="success-message" role="status">
          <Icon name="check" size={17} />
          {editor.feedback}
        </p>
      )}
      <div className="trabajos-workspace">
        <TrabajosDirectory
          directory={directory}
          selectedId={editor.selected?.id}
          onSelect={editor.selectTrabajo}
          disabled={editor.isBusy}
        />
        <TrabajoPanel
          editor={editor}
          catalogos={catalogos}
          isAdmin={session?.user.rol === 'Admin'}
        />
      </div>
    </main>
  )
}
