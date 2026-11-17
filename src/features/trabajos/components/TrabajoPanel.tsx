import { useState } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import {
  claseEstadoTrabajo,
  formatearFecha,
  formatearFechaHora,
  formatearHoras,
  formatearMoneda,
} from '../types'
import { TrabajoForm } from './TrabajoForm'
import type { TrabajoCatalogosState } from '../hooks/useTrabajoCatalogos'
import type { TrabajoEditorState } from '../hooks/useTrabajoEditor'

export function TrabajoPanel({
  editor,
  catalogos,
  isAdmin,
}: {
  editor: TrabajoEditorState
  catalogos: TrabajoCatalogosState
  isAdmin: boolean
}) {
  const {
    mode,
    selected,
    formKey,
    sugerirCodigo,
    handleSave,
    cancelEdit,
    startEdit,
    confirmAnnul,
    annulError,
    isAnnulling,
    setConfirmAnnul,
    setAnnulError,
    handleAnular,
  } = editor
  const [motivo, setMotivo] = useState('')

  const puedeAnular = Boolean(
    selected && selected.estado !== 'Anulado' && selected.montoAbonado === 0,
  )

  return (
    <aside id="trabajo-panel" className="trabajo-panel" aria-labelledby="trabajo-panel-title">
      <div className="trabajo-panel-heading">
        <span className="module-icon">
          <Icon name={mode === 'view' ? 'briefcase' : 'edit'} size={21} />
        </span>
        <div>
          <h2 id="trabajo-panel-title">
            {mode === 'create'
              ? 'Registrar trabajo'
              : mode === 'edit'
                ? 'Editar trabajo'
                : 'Detalle del trabajo'}
          </h2>
          <p>
            {mode === 'view'
              ? 'Horas, montos y pagos en un solo lugar.'
              : 'Completa los datos del servicio.'}
          </p>
        </div>
      </div>
      {catalogos.error && mode !== 'view' && (
        <div role="alert">
          <p className="form-error">{catalogos.error}</p>
          <button type="button" className="button-secondary" onClick={catalogos.reload}>
            Reintentar catálogos
          </button>
        </div>
      )}
      {mode !== 'view' ? (
        <TrabajoForm
          key={formKey}
          trabajo={mode === 'edit' ? (selected ?? undefined) : undefined}
          clientes={catalogos.clientes}
          cuentas={catalogos.cuentas}
          clientesTruncados={catalogos.clientesTruncados}
          busquedaClientes={catalogos.busquedaClientes}
          onBuscarClientes={catalogos.setBusquedaClientes}
          isLoadingCatalogos={catalogos.isLoading}
          isAdmin={isAdmin}
          sugerirCodigo={sugerirCodigo}
          onCrearCuenta={catalogos.agregarCuenta}
          onSave={handleSave}
          onCancel={selected ? cancelEdit : undefined}
        />
      ) : (
        selected && (
          <>
            <div className="trabajo-detail-header">
              <div>
                <h3>{selected.codigoTrabajo}</h3>
                <p>{selected.nombreCliente}</p>
              </div>
              <span className={claseEstadoTrabajo(selected.estado)}>{selected.estado}</span>
            </div>
            <div className="trabajo-detail-meta">
              <span>
                <Icon name="briefcase" size={14} />
                {selected.tipoServicio}
              </span>
              <span>
                <Icon name="clock" size={14} />
                {formatearHoras(selected.cantidadHoras)}
              </span>
              <span>
                <Icon name="chart" size={14} />
                {formatearFecha(selected.fechaTrabajo)}
              </span>
            </div>
            <dl className="trabajo-details">
              <div>
                <dt>Tarifa por hora</dt>
                <dd>{formatearMoneda(selected.tarifaPorHora)}</dd>
              </div>
              <div>
                <dt>Subtotal</dt>
                <dd>{formatearMoneda(selected.subtotal)}</dd>
              </div>
              <div>
                <dt>IVA ({selected.porcentajeIva}%)</dt>
                <dd>{formatearMoneda(selected.montoTotal - selected.subtotal)}</dd>
              </div>
              <div className="trabajo-detail-total">
                <dt>Total</dt>
                <dd>{formatearMoneda(selected.montoTotal)}</dd>
              </div>
              <div>
                <dt>Abonado</dt>
                <dd>{formatearMoneda(selected.montoAbonado)}</dd>
              </div>
              <div className="trabajo-detail-saldo">
                <dt>Saldo pendiente</dt>
                <dd>{formatearMoneda(selected.saldoPendiente)}</dd>
              </div>
              {selected.pagadoInmediato && (
                <div>
                  <dt>Cuenta del pago inmediato</dt>
                  <dd>{selected.nombreCuenta ?? 'Cuenta no disponible'}</dd>
                </div>
              )}
            </dl>
            <div className="trabajo-description">
              <h4>Descripción</h4>
              <p>{selected.descripcion || 'Sin descripción registrada.'}</p>
            </div>
            <div className="trabajo-audit">
              <span>Registrado: {formatearFechaHora(selected.fechaCreacion)}</span>
              <span>Actualizado: {formatearFechaHora(selected.fechaActualizacion)}</span>
            </div>
            {selected.estado === 'Anulado' && (
              <div className="trabajo-annulled" role="status">
                <h4>
                  Anulado el{' '}
                  {selected.fechaAnulacion ? formatearFechaHora(selected.fechaAnulacion) : '—'}
                </h4>
                <p>{selected.motivoAnulacion || 'Sin motivo registrado.'}</p>
              </div>
            )}
            {selected.estado !== 'Anulado' && (
              <button className="button-secondary edit-trabajo-button" onClick={startEdit}>
                <Icon name="edit" size={16} />
                Editar trabajo
              </button>
            )}
            {isAdmin && selected.estado !== 'Anulado' && (
              <div className="trabajo-status-action">
                {puedeAnular ? (
                  confirmAnnul ? (
                    <div className="status-confirmation">
                      <p>
                        ¿Anular este trabajo? Su historial se conservará, pero ya no se podrá
                        editar.
                      </p>
                      <label htmlFor="trabajo-motivo-anulacion">Motivo de la anulación *</label>
                      <textarea
                        id="trabajo-motivo-anulacion"
                        value={motivo}
                        onChange={(event) => setMotivo(event.target.value)}
                        maxLength={500}
                        rows={2}
                        placeholder="Explica por qué se anula"
                      />
                      {annulError && (
                        <p className="form-error" role="alert">
                          {annulError}
                        </p>
                      )}
                      <div>
                        <button
                          className="button-secondary"
                          disabled={isAnnulling}
                          onClick={() => {
                            setConfirmAnnul(false)
                            setAnnulError('')
                            setMotivo('')
                          }}
                        >
                          Cancelar
                        </button>
                        <button
                          className="button-primary"
                          disabled={isAnnulling}
                          onClick={() => {
                            if (!motivo.trim()) {
                              setAnnulError('Indica el motivo de la anulación.')
                              return
                            }
                            void handleAnular(motivo)
                          }}
                        >
                          {isAnnulling ? 'Anulando…' : 'Confirmar anulación'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      className="text-button"
                      onClick={() => {
                        setMotivo('')
                        setAnnulError('')
                        setConfirmAnnul(true)
                      }}
                    >
                      Anular trabajo
                    </button>
                  )
                ) : (
                  <p className="trabajo-annul-note">
                    No puedes anular un trabajo con abonos registrados. Revierte los abonos primero.
                  </p>
                )}
              </div>
            )}
          </>
        )
      )}
    </aside>
  )
}
