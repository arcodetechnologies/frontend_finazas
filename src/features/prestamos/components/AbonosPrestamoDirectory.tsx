import { ActionButton } from '../../../shared/ui/ActionButton'
import { DirectorioFinanciero } from '../../finanzas/components/DirectorioFinanciero'
import { useDirectorioFinanciero } from '../../finanzas/hooks/useDirectorioFinanciero'
import { formatearFecha } from '../../../shared/format/fechas'
import { formatearMoneda } from '../../../shared/format/colones'
import { isAbonoPrestamo } from '../types'
import type { AbonoPrestamo } from '../types'

export function AbonosPrestamoDirectory({
  token,
  prestamoId,
  isAdmin,
  onAnular,
}: {
  token: string
  prestamoId: string
  isAdmin: boolean
  onAnular: (abono: AbonoPrestamo) => void
}) {
  const directory = useDirectorioFinanciero(
    token,
    `/prestamos/${prestamoId}/abonos`,
    isAbonoPrestamo,
  )
  return (
    <section className="prestamo-abonos" aria-label="Historial de abonos del préstamo">
      <DirectorioFinanciero
        directory={directory}
        ariaLabel="Abonos del préstamo"
        estados={['Activo', 'Anulado']}
        resumen="Abonado vigente"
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
              </>
            ),
          },
        ]}
        acciones={(row) =>
          isAdmin && !row.anulado ? (
            <ActionButton
              icon="power"
              tone="warning"

              aria-label={`Anular abono ${row.id}`}
              onClick={() => onAnular(row)}
            >
              Anular abono
            </ActionButton>
          ) : null
        }
      />
    </section>
  )
}
