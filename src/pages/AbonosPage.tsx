import { ActionButton } from '../shared/ui/ActionButton'
import { useAuth } from '../features/auth/hooks/useAuth'
import { useAbonosDirectory } from '../features/abonos/hooks/useAbonosDirectory'
import { useAbonoEditor } from '../features/abonos/hooks/useAbonoEditor'
import { AbonoDialog } from '../features/abonos/components/AbonoDialog'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { DirectorioFinanciero } from '../features/finanzas/components/DirectorioFinanciero'
import { formatearFecha } from '../shared/format/fechas'
import { formatearMoneda } from '../shared/format/colones'
import { ClienteSelect } from '../features/finanzas/components/ClienteSelect'

export function AbonosPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const isAdmin = session?.user.rol === 'Admin'
  const directory = useAbonosDirectory(token)
  const editor = useAbonoEditor(token, directory, () => {})

  return (
    <PaginaFinanciera
      title="Abonos"
      description="Registra pagos y lleva el control de los saldos pendientes."
      newLabel="Nuevo abono"
      onNew={editor.newAbono}
      notice={editor.feedback}
    >
      <DirectorioFinanciero
        directory={directory}
        estados={[
          { value: 'vigentes', label: 'Registrados' },
          { value: 'anulados', label: 'Anulados' },
        ]}
        selectedId={editor.selected?.id}
        onSelect={editor.selectAbono}
        onEdit={isAdmin ? editor.editAbono : undefined}
        canEdit={(r) => !r.anulado}
        disabled={editor.isBusy}
        resumen="Abonos vigentes del filtro"
        ariaLabel="Historial de abonos"
        filtrosExtra={
          <ClienteSelect
            token={token}
            value={directory.filtros.clienteId}
            onChange={(value) => directory.filtrar('clienteId', value)}
            idPrefix="historial-abonos-"
          />
        }
        columns={[
          {
            label: 'Trabajo y cliente',
            kind: 'primary',
            value: (r) => (
              <>
                {r.codigoTrabajo}
                <small>{r.nombreCliente}</small>
              </>
            ),
          },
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
          { label: 'Monto', kind: 'money', value: (r) => formatearMoneda(r.montoAbono) },
          {
            label: 'Estado',
            value: (r) => (
              <span className={`gestion-badge ${r.anulado ? 'is-inactive' : ''}`}>
                {r.anulado ? 'Anulado' : 'Registrado'}
              </span>
            ),
          },
        ]}
        acciones={(r) =>
          isAdmin ? (
            <ActionButton
              icon="trash"
              tone="danger"

              type="button"
              aria-label={`Eliminar abono ${r.id}`}
              aria-haspopup="dialog"
              disabled={editor.isBusy || (!r.anulado && !r.permiteAnular)}
              title={
                !r.anulado && !r.permiteAnular
                  ? 'Este abono requiere revisar su conciliación antes de eliminarlo.'
                  : undefined
              }
              onClick={() => editor.requestAnular(r)}
            >
              Eliminar
            </ActionButton>
          ) : null
        }
      />
      <AbonoDialog editor={editor} token={token} isAdmin={isAdmin} />
    </PaginaFinanciera>
  )
}
