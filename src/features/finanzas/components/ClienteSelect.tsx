import { useCallback, useState } from 'react'
import { listarClientes } from '../../clientes/api/clientesApi'
import { useRemoteData } from '../../../shared/hooks/useRemoteData'
import { Campo } from './CamposFinancieros'
export function ClienteSelect({
  token,
  value,
  onChange,
  required = false,
  soloActivos = false,
}: {
  token: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  soloActivos?: boolean
}) {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<{ id: string; nombreCompleto: string } | null>(null)
  const clientes = useRemoteData(
    useCallback(
      (signal: AbortSignal) =>
        listarClientes(token, {
          search,
          estado: soloActivos ? 'activos' : 'todos',
          page: 1,
          pageSize: 100,
          signal,
        }),
      [token, search, soloActivos],
    ),
    250,
  )
  const rows = clientes.data?.items ?? []
  const options = selected && !rows.some((x) => x.id === selected.id) ? [selected, ...rows] : rows
  return (
    <>
      <Campo name="buscarCliente" label="Buscar cliente">
        <input
          id="buscarCliente"
          value={search}
          maxLength={150}
          type="search"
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
      <Campo name="clienteId" label={required ? 'Cliente *' : 'Cliente'}>
        <select
          name="clienteId"
          id="clienteId"
          required={required}
          value={value}
          onChange={(e) => {
            onChange(e.target.value)
            setSelected(options.find((x) => x.id === e.target.value) ?? null)
          }}
        >
          <option value="">{required ? 'Selecciona un cliente' : 'Todos los clientes'}</option>
          {options.map((x) => (
            <option key={x.id} value={x.id}>
              {x.nombreCompleto}
            </option>
          ))}
        </select>
      </Campo>
    </>
  )
}
