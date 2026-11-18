import { ColonesInput } from '../../shared/ui/ColonesInput'
import { useCallback, useState } from 'react'
import { listarClientes } from '../clientes/api/clientesApi'
import { useRemoteData } from '../../shared/hooks/useRemoteData'
import { OperacionForm } from '../finanzas/components/OperacionForm'
import { Campo, FechaCampo } from '../finanzas/components/CamposFinancieros'
import { texto } from '../finanzas/formValues'
import { MAXIMO_MONTO } from '../../shared/constants/montos'
import type { GuardarCotizacion } from './hooks/useCotizacionEditor'
interface Linea {
  key: string
  equipo: string
  descripcion: string
  horas: string
  minutos: string
  tarifa: string | null
}
function nuevaLinea(): Linea {
  return {
    key: crypto.randomUUID(),
    equipo: 'BackHoe',
    descripcion: '',
    horas: '1',
    minutos: '0',
    tarifa: '',
  }
}
export function CotizacionForm({
  token,
  onSave,
  onCancel,
  onPendingChange,
}: {
  token: string
  onSave: (data: GuardarCotizacion) => Promise<void>
  onCancel: () => void
  onPendingChange: (pending: boolean) => void
}) {
  const [search, setSearch] = useState('')
  const [clienteId, setClienteId] = useState('')
  const [selectedCliente, setSelectedCliente] = useState<{
    id: string
    nombreCompleto: string
  } | null>(null)
  const [lineas, setLineas] = useState<Linea[]>(() => [nuevaLinea()])
  const clientes = useRemoteData(
    useCallback(
      (signal: AbortSignal) =>
        listarClientes(token, { search, estado: 'activos', page: 1, pageSize: 100, signal }),
      [token, search],
    ),
    250,
  )
  const opciones = clientes.data?.items ?? []
  const disponibles =
    selectedCliente && !opciones.some((c) => c.id === selectedCliente.id)
      ? [selectedCliente, ...opciones]
      : opciones
  function change<T extends keyof Linea>(key: string, field: T, value: Linea[T]) {
    setLineas((rows) => rows.map((x) => (x.key === key ? { ...x, [field]: value } : x)))
  }
  return (
    <OperacionForm
      label="Guardar cotización"
      hint="Cada servicio se calcula por sus minutos reales. El servidor confirma subtotal, IVA y total. No se mueve dinero."
      onCancel={onCancel}
      onPendingChange={onPendingChange}
      onSubmit={async (data, operacionId) => {
        const items = lineas.map((x) => {
          if (
            !/^\d+$/.test(x.horas) ||
            !/^\d+$/.test(x.minutos) ||
            Number(x.minutos) > 59 ||
            Number(x.horas) > 999999 ||
            !/^\d+(?:\.\d{1,2})?$/.test(x.tarifa ?? '') ||
            Number(x.tarifa) <= 0 ||
            Number(x.tarifa) > MAXIMO_MONTO
          )
            throw new Error('Revisa las horas, los minutos (00 a 59) y la tarifa de cada servicio.')
          return {
            equipo: x.equipo,
            descripcion: x.descripcion || null,
            cantidadHoras: Number(
              `${Number(x.horas)}.${String(Number(x.minutos)).padStart(2, '0')}`,
            ),
            tarifaPorHora: Number(x.tarifa),
          }
        })
        await onSave({
          operacionId,
          clienteId,
          fecha: texto(data, 'fecha'),
          validezDias: Number(texto(data, 'validezDias')),
          porcentajeIva: Number(texto(data, 'iva') || 0),
          notasInternas: texto(data, 'notas') || null,
          terminosCondiciones: texto(data, 'terminos') || null,
          items,
        })
      }}
    >
      <FechaCampo />
      <Campo name="buscarCliente" label="Buscar cliente">
        <input
          id="buscarCliente"
          type="search"
          value={search}
          maxLength={150}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Nombre, teléfono o correo"
        />
      </Campo>
      {clientes.error && (
        <p role="alert">
          {clientes.error}
          <button type="button" className="text-button" onClick={clientes.reload}>
            Reintentar clientes
          </button>
        </p>
      )}
      <Campo name="clienteId" label="Cliente *">
        <select
          id="clienteId"
          name="clienteId"
          value={clienteId}
          required
          onChange={(e) => {
            setClienteId(e.target.value)
            setSelectedCliente(disponibles.find((c) => c.id === e.target.value) ?? null)
          }}
        >
          <option value="">Selecciona un cliente activo</option>
          {disponibles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombreCompleto}
            </option>
          ))}
        </select>
      </Campo>
      <div className="abono-amount-row">
        <Campo name="validezDias" label="Vigencia (días) *">
          <input
            id="validezDias"
            name="validezDias"
            type="number"
            defaultValue={15}
            min={1}
            max={365}
            step={1}
            required
          />
        </Campo>
        <Campo name="iva" label="IVA (%)">
          <input id="iva" name="iva" type="number" defaultValue={0} min={0} max={100} step="0.01" />
        </Campo>
      </div>
      <input type="hidden" name="items" value={JSON.stringify(lineas)} />
      <div className="cotizacion-lineas">
        {lineas.map((x, index) => (
          <div className="cotizacion-linea" key={x.key}>
            <h3>Servicio {index + 1}</h3>
            <Campo name={`equipo-${x.key}`} label="Equipo *">
              <select
                id={`equipo-${x.key}`}
                value={x.equipo}
                onChange={(e) => change(x.key, 'equipo', e.target.value)}
              >
                <option>BackHoe</option>
                <option>Vagoneta</option>
              </select>
            </Campo>
            <div className="abono-amount-row">
              <Campo name={`horas-${x.key}`} label="Horas *">
                <input
                  id={`horas-${x.key}`}
                  type="number"
                  value={x.horas}
                  min={0}
                  max={999999}
                  step={1}
                  required
                  onChange={(e) => change(x.key, 'horas', e.target.value)}
                />
              </Campo>
              <Campo name={`minutos-${x.key}`} label="Minutos *">
                <input
                  id={`minutos-${x.key}`}
                  type="number"
                  value={x.minutos}
                  min={0}
                  max={59}
                  step={1}
                  required
                  onChange={(e) => change(x.key, 'minutos', e.target.value)}
                />
              </Campo>
            </div>
            <Campo name={`tarifa-${x.key}`} label="Tarifa por hora (₡) *">
              <ColonesInput
                id={`tarifa-${x.key}`}
                value={x.tarifa}
                max={MAXIMO_MONTO}
                required
                onValueChange={(value) => change(x.key, 'tarifa', value)}
              />
            </Campo>
            <Campo name={`descripcion-${x.key}`} label="Descripción del servicio">
              <textarea
                id={`descripcion-${x.key}`}
                value={x.descripcion}
                maxLength={300}
                onChange={(e) => change(x.key, 'descripcion', e.target.value)}
              />
            </Campo>
            <button
              type="button"
              className="text-button"
              disabled={lineas.length === 1}
              onClick={() => setLineas((rows) => rows.filter((l) => l.key !== x.key))}
            >
              Quitar servicio {index + 1}
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="button-secondary"
        disabled={lineas.length >= 50}
        onClick={() => setLineas((rows) => [...rows, nuevaLinea()])}
      >
        + Agregar servicio
      </button>
      <Campo wide name="notas" label="Notas internas (no salen en el PDF)">
        <textarea id="notas" name="notas" maxLength={500} />
      </Campo>
      <Campo wide name="terminos" label="Términos y condiciones">
        <textarea id="terminos" name="terminos" maxLength={1000} />
      </Campo>
    </OperacionForm>
  )
}
