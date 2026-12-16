import { Fragment, useCallback, useState } from 'react'
import { useAuth } from '../auth/hooks/useAuth'
import { useRemoteData } from '../../shared/hooks/useRemoteData'
import { apiRequest } from '../../shared/api/httpClient'
import {
  isTrabajosPage,
  formatearDuracion,
  formatearHoras,
  materialesDeTrabajo,
  type Trabajo,
} from '../trabajos/types'
import { formatearFecha } from '../../shared/format/fechas'
import { formatearMoneda } from '../../shared/format/colones'
import { PaginaFinanciera } from '../finanzas/components/PaginaFinanciera'
import { Campo } from '../finanzas/components/CamposFinancieros'
import { ClienteSelect } from '../finanzas/components/ClienteSelect'
import { StatCards, type StatItem } from '../../shared/ui/StatCards'
import { Paginacion } from '../../shared/ui/Paginacion'
import { descargarPdf } from './descargarPdf'
import { SeleccionTrabajos } from './SeleccionTrabajos'
import { VistaPreviaPdf } from './VistaPreviaPdf'
import './Reportes.css'
export function HistorialTrabajos() {
  const { session } = useAuth(),
    token = session?.accessToken ?? ''
  const [filter, setFilter] = useState({
    clienteId: '',
    tipoServicio: '',
    modalidadCobro: '',
    estado: '',
    fechaDesde: '',
    fechaHasta: '',
    search: '',
    page: 1,
  })
  const [downloading, setDownloading] = useState(false),
    [downloadError, setDownloadError] = useState('')
  const [previewPath, setPreviewPath] = useState<string | null>(null)
  const [seleccionados, setSeleccionados] = useState<Trabajo[]>([])
  const soloPendientes = filter.estado === 'Pendiente'
  const parametros = new URLSearchParams(
    [['excluirAnulados', 'true'], ...Object.entries(filter)]
      .filter(([key, value]) => key !== 'page' && value !== '')
      .map(([k, v]) =>
        k === 'estado' && v === 'Pendiente' ? ['soloConSaldo', 'true'] : [k, String(v)],
      ),
  )
  seleccionados.forEach((trabajo) => parametros.append('ids', trabajo.id))
  const params = parametros.toString()
  const load = useCallback(
    async (signal: AbortSignal) => {
      const body = await apiRequest(`/trabajos?${params}&page=${filter.page}`, {
        accessToken: token,
        signal,
      })
      if (
        !isTrabajosPage(body) ||
        !Number.isFinite(body.totalFacturado) ||
        !Number.isFinite(body.totalSubtotal) ||
        !Number.isFinite(body.totalIva) ||
        (soloPendientes && !Number.isFinite(body.totalPendiente))
      )
        throw new Error('No se pudo cargar el reporte.')
      return body
    },
    [token, params, filter.page, soloPendientes],
  )
  const remote = useRemoteData(load, filter.search ? 250 : 0)
  const servicioSeleccionado =
    filter.modalidadCobro === 'Hora' && !filter.tipoServicio
      ? 'Hora'
      : filter.tipoServicio === 'Vagoneta' && filter.modalidadCobro
        ? `Vagoneta-${filter.modalidadCobro}`
        : filter.tipoServicio
  const hayIva = (remote.data?.totalIva ?? 0) > 0
  const hayViajes = (remote.data?.totalViajes ?? 0) > 0
  function filtrar(key: keyof typeof filter, value: string | number) {
    setFilter((current) => ({ ...current, [key]: value, page: key === 'page' ? Number(value) : 1 }))
  }
  function elegirServicio(value: string) {
    if (value === 'Hora') {
      setFilter((current) => ({ ...current, tipoServicio: '', modalidadCobro: 'Hora', page: 1 }))
      return
    }
    const [tipoServicio, modalidadCobro = ''] = value.split('-')
    setFilter((current) => ({ ...current, tipoServicio, modalidadCobro, page: 1 }))
  }
  async function download() {
    if (downloading) return
    setDownloading(true)
    setDownloadError('')
    try {
      await descargarPdf(token, `/reportes/trabajos.pdf?${params}`, 'Reporte-de-trabajos-PIS.pdf')
    } catch (e) {
      setDownloadError(e instanceof Error ? e.message : 'No se pudo descargar.')
    } finally {
      setDownloading(false)
    }
  }
  return (
    <PaginaFinanciera
      title="Reportes"
      description="Prepara un reporte de trabajo con el detalle de los servicios, sus horas o viajes, IVA y total."
    >
      <section className="reporte-presentacion" aria-label="Reporte de trabajos PIS">
        <div className="reporte-logo">
          <img src="/brand/pis-logo.png" alt="PIS Movimientos de tierra" />
        </div>
        <div>
          <p className="eyebrow">PIS MOVIMIENTOS DE TIERRA</p>
          <h2>Reporte de Trabajo</h2>
        </div>
      </section>
      <section className="gestion-card">
        <div className="historial-filtros">
          <ClienteSelect
            token={token}
            value={filter.clienteId}
            onChange={(value) => filtrar('clienteId', value)}
          />
          <Campo name="servicio" label="Servicio">
            <select
              id="servicio"
              value={servicioSeleccionado}
              onChange={(e) => elegirServicio(e.target.value)}
            >
              <option value="">Todos los servicios</option>
              <option value="Hora">BackHoe y Vagoneta por hora (sin viajes)</option>
              <option value="BackHoe">BackHoe</option>
              <option value="Vagoneta">Vagoneta (hora y viaje)</option>
              <option value="Vagoneta-Hora">Vagoneta por hora</option>
              <option value="Vagoneta-Viaje">Vagoneta por viaje</option>
            </select>
          </Campo>
          <Campo name="estado" label="Estado">
            <select
              id="estado"
              value={filter.estado}
              onChange={(e) => filtrar('estado', e.target.value)}
            >
              <option value="">Todos los estados</option>
              {['Pendiente', 'Pagado'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Campo>
          <Campo name="fechaDesde" label="Desde">
            <input
              id="fechaDesde"
              type="date"
              value={filter.fechaDesde}
              onChange={(e) => filtrar('fechaDesde', e.target.value)}
            />
          </Campo>
          <Campo name="fechaHasta" label="Hasta">
            <input
              id="fechaHasta"
              type="date"
              value={filter.fechaHasta}
              onChange={(e) => filtrar('fechaHasta', e.target.value)}
            />
          </Campo>
          <Campo name="search" label="Buscar trabajo">
            <input
              id="search"
              type="search"
              value={filter.search}
              maxLength={150}
              onChange={(e) => filtrar('search', e.target.value)}
              placeholder="Código, cliente o descripción"
            />
          </Campo>
        </div>
        <SeleccionTrabajos
          token={token}
          seleccionados={seleccionados}
          onChange={setSeleccionados}
        />
        {seleccionados.length > 0 && (
          <p className="reporte-seleccion-aviso" role="status">
            Se incluirán {seleccionados.length}{' '}
            {seleccionados.length === 1 ? 'trabajo específico' : 'trabajos específicos'} además de
            los resultados de los filtros.
          </p>
        )}
        <div className="gestion-account-actions">
          <button className="button-secondary" disabled={remote.isLoading} onClick={remote.reload}>
            Actualizar reporte
          </button>
          <button
            id="visualizar-reporte-pdf"
            type="button"
            className="button-secondary"
            disabled={remote.isLoading || !!remote.error}
            onClick={() => setPreviewPath(`/reportes/trabajos.pdf?${params}`)}
          >
            Visualizar
          </button>
          <button
            className="button-primary"
            disabled={downloading || remote.isLoading || !!remote.error}
            onClick={() => void download()}
          >
            {downloading ? 'Preparando PDF…' : 'Descargar reporte PDF'}
          </button>
        </div>
        {downloadError && (
          <p role="alert" className="form-error">
            {downloadError}
          </p>
        )}
        <div className="reporte-totales">
          <StatCards
            label="Totales del reporte"
            isLoading={remote.isLoading}
            error={remote.error}
            onRetry={remote.reload}
            items={(
              [
                {
                  label: soloPendientes ? 'Importe de los trabajos' : 'Subtotal de servicios',
                  value: formatearMoneda(
                    (soloPendientes ? remote.data?.totalFacturado : remote.data?.totalSubtotal) ??
                      0,
                  ),
                  icon: 'briefcase',
                  tone: 'mint',
                  format: 'currency',
                  detail: hayIva
                    ? soloPendientes
                      ? 'Total original, con IVA y materiales'
                      : 'Importe de los servicios antes de IVA'
                    : 'Importe de los servicios y materiales',
                },
                {
                  label: soloPendientes ? 'Abonado' : 'IVA',
                  value: formatearMoneda(
                    (soloPendientes ? remote.data?.gananciasDelPeriodo : remote.data?.totalIva) ??
                      0,
                  ),
                  icon: 'chart',
                  tone: 'violet',
                  format: 'currency',
                  detail: soloPendientes
                    ? 'Pagos ya aplicados a estos trabajos'
                    : 'Impuesto aplicado a los servicios',
                },
                {
                  label: soloPendientes ? 'Total por Pagar' : 'Total general',
                  value: formatearMoneda(
                    (soloPendientes ? remote.data?.totalPendiente : remote.data?.totalFacturado) ??
                      0,
                  ),
                  icon: 'wallet',
                  tone: 'green',
                  format: 'currency',
                  detail: soloPendientes
                    ? 'Saldo pendiente después de descontar abonos'
                    : hayIva
                      ? 'Subtotal de servicios más IVA'
                      : 'Total de servicios y materiales',
                },
              ] satisfies StatItem[]
            ).filter((item) => item.label !== 'IVA' || hayIva)}
          />
        </div>
        <div className="historial-horas" aria-live="polite">
          {['BackHoe', 'Vagoneta'].map((servicio) => (
            <div className="gestion-summary" key={servicio}>
              <h2>Total de horas de {servicio}</h2>
              <strong>
                {remote.isLoading || remote.error
                  ? '—'
                  : formatearDuracion(remote.data?.horasPorServicio[servicio] ?? 0)}
              </strong>
              <small>Horas y minutos (HH:MM).</small>
            </div>
          ))}
          <div className="gestion-summary">
            <h2>Total de viajes</h2>
            <strong>
              {remote.isLoading || remote.error ? '—' : (remote.data?.totalViajes ?? 0)}
            </strong>
            <small>Según los filtros; excluye trabajos anulados.</small>
          </div>
        </div>
        {remote.isLoading ? (
          <p role="status">Consultando reporte…</p>
        ) : remote.error ? (
          <p role="alert">{remote.error}</p>
        ) : (
          <>
            <div
              className="gestion-table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Tabla de registros"
            >
              <table className="gestion-table">
                <thead>
                  <tr>
                    <th>Servicio</th>
                    <th>Horas / viajes</th>
                    <th>Descripción</th>
                    <th>Tarifa / unidad</th>
                    {hayViajes && <th>Precio por viaje</th>}
                    {soloPendientes ? (
                      <>
                        <th>Total del trabajo</th>
                        <th>Abonado</th>
                        <th>Saldo por cobrar</th>
                      </>
                    ) : (
                      <>
                        <th>Subtotal</th>
                        {hayIva && <th>IVA</th>}
                        <th>Total</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {remote.data?.items.map((x) => {
                    const materiales = materialesDeTrabajo(x)
                    return (
                      <Fragment key={x.id}>
                        <tr>
                          <td>
                            <strong>{x.tipoServicio}</strong>
                            <small>{x.codigoTrabajo}</small>
                            <small>{formatearFecha(x.fechaTrabajo)}</small>
                          </td>
                          <td>
                            <strong>
                              {x.modalidadCobro === 'Viaje'
                                ? `${x.cantidadViajes ?? 0} viajes`
                                : formatearHoras(x.cantidadHoras)}
                            </strong>
                          </td>
                          <td>
                            <span>{x.descripcion || 'Sin descripción registrada.'}</span>
                            <small>{x.nombreCliente}</small>
                          </td>
                          <td>
                            {x.modalidadCobro !== 'Viaje' && (
                              <span>{formatearMoneda(x.tarifaPorHora)} / hora</span>
                            )}
                          </td>
                          {hayViajes && (
                            <td>
                              {x.modalidadCobro === 'Viaje' &&
                                formatearMoneda(x.tarifaPorViaje ?? 0)}
                            </td>
                          )}
                          {!soloPendientes && (
                            <td>
                              {formatearMoneda(
                                x.subtotalServicio ??
                                  x.subtotal - materiales.reduce((sum, m) => sum + m.importe, 0),
                              )}
                            </td>
                          )}
                          {soloPendientes ? (
                            <>
                              <td rowSpan={materiales.length + 1}>
                                {formatearMoneda(x.montoTotal)}
                              </td>
                              <td rowSpan={materiales.length + 1}>
                                {formatearMoneda(x.montoAbonado)}
                              </td>
                              <td rowSpan={materiales.length + 1}>
                                <strong>
                                  {formatearMoneda(Math.max(x.subtotal - x.montoAbonado, 0))}
                                </strong>
                              </td>
                            </>
                          ) : (
                            <>
                              {hayIva && (
                                <td rowSpan={materiales.length + 1}>
                                  {x.montoTotal > x.subtotal && (
                                    <>
                                      {formatearMoneda(x.montoTotal - x.subtotal)}
                                      <small>{x.porcentajeIva}%</small>
                                    </>
                                  )}
                                </td>
                              )}
                              <td rowSpan={materiales.length + 1}>
                                <strong>{formatearMoneda(x.montoTotal)}</strong>
                              </td>
                            </>
                          )}
                        </tr>
                        {materiales.map((material, index) => (
                          <tr key={index}>
                            <td>
                              <strong>Material</strong>
                            </td>
                            <td>{material.cantidad}</td>
                            <td>{material.nombre}</td>
                            <td>{formatearMoneda(material.precioUnitario)} / unidad</td>
                            {hayViajes && <td />}
                            {!soloPendientes && <td>{formatearMoneda(material.importe)}</td>}
                          </tr>
                        ))}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {!remote.data?.items.length && (
              <p className="gestion-empty">No hay trabajos en este período.</p>
            )}
            <Paginacion
              page={filter.page}
              totalPages={Math.ceil((remote.data?.totalCount ?? 0) / 10)}
              onChange={(page) => filtrar('page', page)}
            />
          </>
        )}
      </section>
      {previewPath && (
        <VistaPreviaPdf token={token} path={previewPath} onClose={() => setPreviewPath(null)} />
      )}
      <p className="gestion-hint">
        El PDF incluye todos los servicios sin anular del filtro, hasta 5.000 trabajos. Las
        cotizaciones se descargan desde su propio detalle.
      </p>
    </PaginaFinanciera>
  )
}
