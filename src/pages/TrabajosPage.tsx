import { useAuth } from '../features/auth/hooks/useAuth'
import { TrabajosDirectory } from '../features/trabajos/components/TrabajosDirectory'
import { TrabajoDialog } from '../features/trabajos/components/TrabajoDialog'
import { useTrabajoEditor } from '../features/trabajos/hooks/useTrabajoEditor'
import { useTrabajosDirectory } from '../features/trabajos/hooks/useTrabajosDirectory'
import { Icon } from '../shared/ui/Icon'
import { useCallback } from 'react'
import { useRemoteData } from '../shared/hooks/useRemoteData'
import { StatCards } from '../shared/ui/StatCards'
import { BusinessIllustration } from '../shared/ui/BusinessIllustration'
import { obtenerEstadisticasTrabajos } from '../features/estadisticas/api/estadisticasApi'
import { formatearMoneda } from '../shared/format/colones'
import './TrabajosPage.css'

export function TrabajosPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const directory = useTrabajosDirectory(token)
  const editor = useTrabajoEditor(token, directory.refresh)
  const { search, estado, tipoServicio, clienteId, fechaDesde, fechaHasta, revision } = directory
  const loadStats = useCallback(
    (signal: AbortSignal) => {
      void revision
      return obtenerEstadisticasTrabajos(
        token,
        { search, estado, tipoServicio, clienteId, fechaDesde, fechaHasta },
        signal,
      )
    },
    [token, search, estado, tipoServicio, clienteId, fechaDesde, fechaHasta, revision],
  )
  const stats = useRemoteData(loadStats, search ? 250 : 0)

  return (
    <main className="dashboard-main trabajos-main" id="main-content" tabIndex={-1}>
      <div className="trabajos-workspace">
        <div className="trabajos-content">
          <section className="trabajos-heading" aria-labelledby="trabajos-title">
            <div>
              <p className="eyebrow">GESTIÓN DEL NEGOCIO</p>
              <h1 id="trabajos-title">Trabajos</h1>
              <p>Servicios, horas y saldos, siempre bajo control.</p>
            </div>
            <div className="trabajos-heading-tools">
              <BusinessIllustration />
              <button
                type="button"
                id="nuevo-trabajo"
                className="button-primary"
                onClick={editor.newTrabajo}
                disabled={editor.isBusy}
              >
                + Nuevo trabajo
              </button>
            </div>
          </section>
          <p className="trabajos-stat-caption">
            Resumen de los trabajos según los filtros seleccionados.
          </p>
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
                detail: stats.data ? `Incluye ${stats.data.anulados} anulados` : 'Incluye anulados',
              },
              { label: 'Pagados', value: stats.data?.pagados ?? 0, icon: 'check', tone: 'green' },
              {
                label: 'Con saldo',
                value: stats.data?.conSaldo ?? 0,
                icon: 'hourglass',
                tone: 'amber',
                detail: 'Pendientes y parciales',
              },
              {
                label: 'Facturado',
                format: 'currency',
                value: formatearMoneda(stats.data?.facturado ?? 0),
                icon: 'coins',
                tone: 'violet',
                detail: 'Excluye anulados',
              },
              {
                label: 'Cobrado',
                format: 'currency',
                value: formatearMoneda(stats.data?.cobrado ?? 0),
                icon: 'incoming',
                tone: 'green',
                detail: 'Abonos vigentes',
              },
              {
                label: 'Por cobrar',
                format: 'currency',
                value: formatearMoneda(stats.data?.porCobrar ?? 0),
                icon: 'wallet',
                tone: 'amber',
                detail: 'Saldo pendiente',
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
            token={token}
            directory={directory}
            selectedId={editor.selected?.id}
            onSelect={editor.selectTrabajo}
            disabled={editor.isBusy}
            onEdit={editor.editTrabajo}
            onAnnul={editor.openAnnul}
            onDelete={editor.openDelete}
            isAdmin={session?.user.rol === 'Admin'}
          />
        </div>
      </div>
      <TrabajoDialog editor={editor} token={token} isAdmin={session?.user.rol === 'Admin'} />
    </main>
  )
}
