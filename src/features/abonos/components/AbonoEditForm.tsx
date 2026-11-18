import { useCallback } from 'react'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
import { apiRequest } from '../../../shared/api/httpClient'
import { ColonesInput } from '../../../shared/ui/ColonesInput'
import { listarCuentas } from '../../cuentas/api/cuentasApi'
import { OperacionForm } from '../../finanzas/components/OperacionForm'
import { Campo, FechaCampo } from '../../finanzas/components/CamposFinancieros'
import { CuentaSelect } from '../../finanzas/components/CuentaSelect'
import { texto, monto } from '../../finanzas/formValues'
import { isTrabajo } from '../../trabajos/types'
import { formatearMoneda } from '../../../shared/format/colones'
import { obtenerAbono } from '../api/abonosApi'
import type { Abono, EditarAbono } from '../types'

export function AbonoEditForm({
  token,
  abono,
  onSave,
  onCancel,
}: {
  token: string
  abono: Abono
  onSave: (data: EditarAbono) => Promise<void>
  onCancel: () => void
}) {
  const remote = useRemoteData(
    useCallback(
      async (signal: AbortSignal) => {
        const [current, work, accounts] = await Promise.all([
          obtenerAbono(token, abono.id, signal),
          apiRequest(`/trabajos/${abono.trabajoId}`, { accessToken: token, signal }),
          listarCuentas(token, { signal }),
        ])
        if (!isTrabajo(work)) throw new Error('No se pudo consultar el saldo del trabajo.')
        if (current.anulado) throw new Error('Este abono ya fue eliminado. Actualiza el listado.')
        if (!current.versionEdicion) throw new Error('Actualiza la página para editar este abono.')
        return { current, work, accounts }
      },
      [token, abono.id, abono.trabajoId],
    ),
  )
  if (remote.isLoading) return <p role="status">Cargando los datos actuales del pago…</p>
  if (remote.error || !remote.data)
    return (
      <div role="alert">
        <p>{remote.error || 'No se pudo leer el abono.'}</p>
        <button className="button-secondary" onClick={remote.reload}>
          Reintentar
        </button>
      </div>
    )
  const { current, work, accounts } = remote.data
  const maximum = Math.round((work.saldoPendiente + current.montoAbono) * 100) / 100
  return (
    <>
      <div className="abono-edit-context">
        <div>
          <span>Trabajo</span>
          <strong>{current.codigoTrabajo}</strong>
        </div>
        <div>
          <span>Cliente</span>
          <strong>{current.nombreCliente}</strong>
        </div>
        <div>
          <span>Monto registrado</span>
          <strong>{formatearMoneda(current.montoAbono)}</strong>
        </div>
        <div>
          <span>Saldo del trabajo</span>
          <strong>{formatearMoneda(work.saldoPendiente)}</strong>
        </div>
      </div>
      <OperacionForm
        label="Guardar cambios del abono"
        onCancel={onCancel}
        hint="El trabajo y el cliente se conservan. Los cambios de monto o cuenta ajustan los saldos y quedan en el libro de movimientos."
        onSubmit={async (data) =>
          onSave({
            cuentaId: texto(data, 'cuentaId'),
            fechaAbono: texto(data, 'fecha'),
            montoAbono: monto(data),
            nota: texto(data, 'nota') || null,
            versionEsperada: current.versionEdicion!,
          })
        }
      >
        <FechaCampo label="Fecha del abono *" defaultValue={current.fechaAbono} />
        <Campo name="monto" label="Monto del abono *">
          <ColonesInput
            id="monto"
            name="monto"
            defaultValue={String(current.montoAbono)}
            max={maximum}
            required
          />
        </Campo>
        <div className="field-wide">
          <CuentaSelect
            cuentas={accounts}
            defaultValue={current.cuentaId}
            label="Cuenta que recibe el abono *"
          />
        </div>
        <Campo wide name="nota" label="Nota o comprobante (opcional)">
          <textarea
            id="nota"
            name="nota"
            defaultValue={current.nota ?? ''}
            maxLength={500}
            data-modal-autofocus
          />
        </Campo>
      </OperacionForm>
    </>
  )
}
