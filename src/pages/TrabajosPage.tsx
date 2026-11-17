import { useAuth } from '../features/auth/hooks/useAuth'
import { TrabajosDirectory } from '../features/trabajos/components/TrabajosDirectory'
import { TrabajoPanel } from '../features/trabajos/components/TrabajoPanel'
import { useTrabajoCatalogos } from '../features/trabajos/hooks/useTrabajoCatalogos'
import { useTrabajoEditor } from '../features/trabajos/hooks/useTrabajoEditor'
import { useTrabajosDirectory } from '../features/trabajos/hooks/useTrabajosDirectory'
import { Icon } from '../shared/ui/Icon'
import { useCallback } from 'react'
import { useRemoteData } from '../shared/hooks/useRemoteData'
import { StatCards } from '../shared/ui/StatCards'
import { BusinessIllustration } from '../shared/ui/BusinessIllustration'
import { obtenerEstadisticasTrabajos } from '../features/estadisticas/api/estadisticasApi'
import { formatearMoneda } from '../features/trabajos/types'
import './TrabajosPage.css'

export function TrabajosPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const directory = useTrabajosDirectory(token)
  const catalogos = useTrabajoCatalogos(token)
  const editor = useTrabajoEditor(token, directory.refresh)
  const { search, estado, tipoServicio, revision } = directory
  const loadStats = useCallback(
    (signal: AbortSignal) => {
      void revision
      return obtenerEstadisticasTrabajos(token, { search, estado, tipoServicio }, signal)
    },
    [token, search, estado, tipoServicio, revision],
  )
  const stats = useRemoteData(loadStats, search ? 250 : 0)

  return (
    <main className="dashboard-main trabajos-main" id="main-content" tabIndex={-1}>
      <div className="trabajos-workspace trabajos-workspace-redesign">
        <div className="trabajos-content">
          <section className="trabajos-heading" aria-labelledby="trabajos-title">
            <div>
              <p className="eyebrow">GESTIÓN DEL NEGOCIO</p>
              <h1 id="trabajos-title">Trabajos</h1>
              <p>Servicios, horas y saldos, siempre bajo control.</p>
            </div>
            <BusinessIllustration />
          </section>
          <StatCards
            label="Estadísticas de trabajos"
            isLoading={stats.isLoading}
            error={stats.error}
            onRetry={stats.reload}
            items={[
              {
                label: 'Trabajos totales',
                value: stats.data?.totalTrabajos ?? 0,
                icon: 'briefcase',
                tone: 'mint',
              },
              { label: 'Pagados', value: stats.data?.pagados ?? 0, icon: 'check', tone: 'green' },
              {
                label: 'Por cobrar',
                value: stats.data?.conSaldo ?? 0,
                icon: 'hourglass',
                tone: 'amber',
                detail: 'Pendientes y parciales',
              },
              {
                label: 'Facturado',
                value: formatearMoneda(stats.data?.facturado ?? 0),
                icon: 'coins',
                tone: 'violet',
                detail: 'Excluye anulados',
              },
            ]}
          />
          {editor.feedback && (
            <p className="success-message" role="status">
              <Icon name="check" size={17} />
              {editor.feedback}
            </p>
          )}
          <TrabajosDirectory
            directory={directory}
            selectedId={editor.selected?.id}
            onSelect={editor.selectTrabajo}
            disabled={editor.isBusy}
            onNew={editor.newTrabajo}
            onEdit={editor.editTrabajo}
            onAnnul={editor.openAnnul}
            isAdmin={session?.user.rol === 'Admin'}
          />
        </div>
        <TrabajoPanel
          key={editor.selected?.id ?? 'new-work'}
          editor={editor}
          catalogos={catalogos}
          isAdmin={session?.user.rol === 'Admin'}
        />
      </div>
    </main>
  )
}
