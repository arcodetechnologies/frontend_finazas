import { OperacionForm } from '../../finanzas/components/OperacionForm'
import { Campo, FechaCampo, MontoCampo } from '../../finanzas/components/CamposFinancieros'
import { texto, monto } from '../../finanzas/formValues'
import { estadosConsumo } from '../types'
import type { Consumo, GuardarConsumo, TarjetaCredito, EstadoConsumo } from '../types'

export function ConsumoForm({
  consumo,
  tarjetas,
  onSave,
  onCancel,
  onPendingChange,
}: {
  consumo?: Consumo
  tarjetas: TarjetaCredito[]
  onSave: (data: GuardarConsumo, operacionId: string) => Promise<void>
  onCancel: () => void
  onPendingChange?: (pending: boolean) => void
}) {
  return (
    <OperacionForm
      label={consumo ? 'Guardar cambios' : 'Guardar consumo'}
      hint="Esta libreta no modifica cuentas bancarias. Marca cada consumo como Pendiente o Pagado."
      onPendingChange={onPendingChange}
      onCancel={onCancel}
      onSubmit={async (data, operacionId) => {
        await onSave(
          {
            tipoTarjeta: texto(data, 'tipoTarjeta'),
            fechaConsumo: texto(data, 'fecha'),
            descripcionComercio: texto(data, 'comercio'),
            detalleAsignacion: texto(data, 'asignacion') || null,
            monto: monto(data),
            estado: texto(data, 'estado') as EstadoConsumo,
          },
          operacionId,
        )
      }}
    >
      <Campo name="tipoTarjeta" label="Tarjeta *">
        <select
          required
          id="tipoTarjeta"
          name="tipoTarjeta"
          defaultValue={consumo?.tipoTarjeta ?? tarjetas[0]?.codigo ?? ''}
          data-modal-autofocus
        >
          <option value="">Selecciona una tarjeta</option>
          {tarjetas.map((t) => (
            <option key={t.codigo} value={t.codigo}>
              {t.nombre}
              {t.ultimosCuatroDigitos ? ` · •••• ${t.ultimosCuatroDigitos}` : ''}
              {t.eliminada ? ' (eliminada)' : ''}
            </option>
          ))}
        </select>
      </Campo>
      <Campo name="estado" label="Estado *">
        <select id="estado" name="estado" defaultValue={consumo?.estado ?? 'Pendiente'}>
          {estadosConsumo.map((state) => (
            <option key={state}>{state}</option>
          ))}
        </select>
      </Campo>
      <FechaCampo defaultValue={consumo?.fechaConsumo} />
      <Campo name="comercio" label="Comercio o concepto *">
        <input
          id="comercio"
          name="comercio"
          maxLength={200}
          required
          defaultValue={consumo?.descripcionComercio}
        />
      </Campo>
      <MontoCampo defaultValue={consumo?.monto} />
      <Campo name="asignacion" label="Asignación (opcional)">
        <input
          id="asignacion"
          name="asignacion"
          maxLength={150}
          defaultValue={consumo?.detalleAsignacion ?? ''}
          placeholder="Ej. BackHoe, Vagoneta, Personal"
        />
      </Campo>
    </OperacionForm>
  )
}
