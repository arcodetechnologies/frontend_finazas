import { ActionButton } from '../../../shared/ui/ActionButton'
import type { CatalogoTarjetasState } from '../hooks/useCatalogoTarjetas'
import type { TarjetaCreditoEditorState } from '../hooks/useTarjetaCreditoEditor'
import './TarjetasCredito.css'

export function TarjetasCreditoDirectory({
  catalogo,
  editor,
  isAdmin,
}: {
  catalogo: CatalogoTarjetasState
  editor: TarjetaCreditoEditorState
  isAdmin: boolean
}) {
  const tarjetas = catalogo.data?.filter((t) => !t.eliminada) ?? []
  return (
    <section className="gestion-card tarjetas-catalogo" aria-label="Mis tarjetas de crédito">
      <div className="tarjetas-catalogo-header">
        <div>
          <h2>Mis tarjetas</h2>
          <p>Administra las tarjetas que utilizas para registrar tus consumos.</p>
        </div>
        {isAdmin && (
          <button
            id="nueva-tarjeta"
            className="button-primary"
            onClick={editor.nueva}
            aria-haspopup="dialog"
          >
            + Nueva tarjeta
          </button>
        )}
      </div>
      {editor.feedback && (
        <p className="tarjetas-catalogo-feedback" role="status">
          {editor.feedback}
        </p>
      )}
      {catalogo.isLoading ? (
        <p className="tarjetas-catalogo-empty" role="status">
          Cargando tarjetas…
        </p>
      ) : catalogo.error ? (
        <div className="tarjetas-catalogo-empty" role="alert">
          <p>{catalogo.error}</p>
          <button className="button-secondary" onClick={catalogo.reload}>
            Reintentar tarjetas
          </button>
        </div>
      ) : !tarjetas.length ? (
        <p className="tarjetas-catalogo-empty">
          No hay tarjetas registradas.{' '}
          {isAdmin
            ? 'Agrega una tarjeta para registrar sus consumos.'
            : 'Solicita a la persona administradora que agregue una tarjeta.'}
        </p>
      ) : (
        <>
          {isAdmin && (
            <p className="gestion-scroll-hint">
              Desliza la tabla para ver Reiniciar gastos y las demás acciones de cada tarjeta.
            </p>
          )}
          <div
            className="gestion-table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Tabla de tarjetas de crédito"
          >
            <table className="gestion-table">
              <caption className="sr-only">Tarjetas de crédito registradas</caption>
              <thead>
                <tr>
                  <th scope="col">Tarjeta</th>
                  <th scope="col">Banco</th>
                  <th scope="col">Terminación</th>
                  <th scope="col">Consumos del período</th>
                  {isAdmin && (
                    <th scope="col" className="gestion-cell-actions">
                      Acciones
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {tarjetas.map((t) => (
                  <tr key={t.id}>
                    <td className="gestion-cell-primary">{t.nombre}</td>
                    <td>{t.banco}</td>
                    <td>
                      {t.ultimosCuatroDigitos ? `•••• ${t.ultimosCuatroDigitos}` : 'Sin registrar'}
                    </td>
                    <td>{t.cantidadConsumos}</td>
                    {isAdmin && (
                      <td className="gestion-cell-actions">
                        <div className="gestion-row-actions">
                          <ActionButton
                            tone="warning"
                            icon="power"
                            aria-label={`Reiniciar gastos de ${t.nombre}`}
                            aria-haspopup="dialog"
                            disabled={editor.isBusy || t.cantidadConsumos === 0}
                            onClick={() => editor.reiniciar(t)}
                          >
                            Reiniciar gastos
                          </ActionButton>
                          <ActionButton
                            tone="edit"
                            icon="edit"
                            aria-label={`Editar tarjeta ${t.nombre}`}
                            aria-haspopup="dialog"
                            disabled={editor.isBusy}
                            onClick={() => editor.editar(t)}
                          >
                            Editar
                          </ActionButton>
                          <ActionButton
                            tone="danger"
                            icon="trash"
                            aria-label={`Eliminar tarjeta ${t.nombre}`}
                            aria-haspopup="dialog"
                            disabled={editor.isBusy}
                            onClick={() => editor.eliminar(t)}
                          >
                            Eliminar
                          </ActionButton>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
