import { ActionButton } from '../../shared/ui/ActionButton'
import { useDirectorioFinanciero } from '../finanzas/hooks/useDirectorioFinanciero'
import { DirectorioFinanciero } from '../finanzas/components/DirectorioFinanciero'
import { isAbonoDeuda } from './types'
import { formatearFecha } from '../../shared/format/fechas'
import { formatearMoneda } from '../../shared/format/colones'

export function AbonosDeuda({
  token,
  deudaId,
  isAdmin,
  disabled = false,
  onAnular,
}: {
  token: string
  deudaId: string
  isAdmin: boolean
  disabled?: boolean
  onAnular: (pagoId: string) => void
}) {
  const directory = useDirectorioFinanciero(token, `/deudas/${deudaId}/abonos`, isAbonoDeuda)
  return (
    <section className="deuda-pagos" aria-label="Historial de pagos de la deuda">
      <h3>Historial de pagos</h3>
      <DirectorioFinanciero
        directory={directory}
        resumen="Pagado vigente"
        disabled={disabled}
        columns={[
          {
            label: 'Fecha y cuenta',
            kind: 'date',
            value: (r) => (
              <>
                {formatearFecha(r.fechaAbono)}
                <small>{r.nombreCuenta}</small>
              </>
            ),
          },
          { label: 'Abono', kind: 'money', value: (r) => formatearMoneda(r.montoAbono) },
          {
            label: 'Estado',
            value: (r) => (
              <>
                {r.anulado ? 'Anulado' : 'Vigente'}
                <small>{r.nota}</small>
                {r.motivoAnulacion && <small>Motivo: {r.motivoAnulacion}</small>}
              </>
            ),
          },
        ]}
        acciones={(r) =>
          isAdmin && !r.anulado ? (
            <ActionButton
              icon="power"
              tone="warning"

              type="button"
              aria-label={`Anular pago ${r.id}`}
              aria-haspopup="dialog"
              disabled={disabled}
              onClick={() => onAnular(r.id)}
            >
              Anular pago
            </ActionButton>
          ) : (
            <span>—</span>
          )
        }
      />
    </section>
  )
}
