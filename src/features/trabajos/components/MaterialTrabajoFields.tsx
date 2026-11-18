import { ColonesInput } from '../../../shared/ui/ColonesInput'
import { MAXIMO_MONTO, type MaterialTrabajo } from '../types'
import { MAXIMO_MATERIALES } from '../calculoMaterialTrabajo'

export interface MaterialDraft {
  key: string
  nombre: string
  cantidad: string
  precio: string | null
}
export function crearMaterialDraft(material?: MaterialTrabajo): MaterialDraft {
  return {
    key: crypto.randomUUID(),
    nombre: material?.nombre ?? '',
    cantidad: material ? String(material.cantidad) : '',
    precio: material ? String(material.precioUnitario) : '',
  }
}

export function MaterialTrabajoFields({
  enabled,
  materiales,
  onEnabled,
  onChange,
}: {
  enabled: boolean
  materiales: MaterialDraft[]
  onEnabled: (value: boolean) => void
  onChange: (items: MaterialDraft[]) => void
}) {
  function cambiar(key: string, changes: Partial<MaterialDraft>) {
    onChange(materiales.map((item) => (item.key === key ? { ...item, ...changes } : item)))
  }
  return (
    <div className="field-span trabajo-material">
      <label className="trabajo-check">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) => onEnabled(event.target.checked)}
        />
        <span>Agregar materiales</span>
      </label>
      {enabled && (
        <>
          {materiales.map((item, index) => (
            <fieldset
              className="trabajo-material-item"
              key={item.key}
              aria-label={`Material ${index + 1}`}
            >
              <div className="trabajo-material-heading">
                <strong>Material {index + 1}</strong>
                <button
                  type="button"
                  className="button-secondary"
                  aria-label={`Quitar material ${index + 1}`}
                  onClick={() => {
                    const remaining = materiales.filter((m) => m.key !== item.key)
                    onChange(remaining.length ? remaining : [crearMaterialDraft()])
                    if (!remaining.length) onEnabled(false)
                  }}
                >
                  Quitar
                </button>
              </div>
              <div className="trabajo-form-grid">
                <div className="field-group field-span">
                  <label htmlFor={`material-nombre-${item.key}`}>Material {index + 1} *</label>
                  <input
                    id={`material-nombre-${item.key}`}
                    value={item.nombre}
                    onChange={(event) => cambiar(item.key, { nombre: event.target.value })}
                    maxLength={150}
                    placeholder="Ej. Material rojo, lastre o arena"
                    required
                  />
                </div>
                <div className="field-group">
                  <label htmlFor={`material-cantidad-${item.key}`}>
                    Cantidad de material {index + 1} *
                  </label>
                  <input
                    id={`material-cantidad-${item.key}`}
                    type="text"
                    inputMode="decimal"
                    value={item.cantidad}
                    onChange={(event) =>
                      cambiar(item.key, { cantidad: event.target.value.replace(',', '.') })
                    }
                    placeholder="Ej. 5"
                    required
                  />
                </div>
                <div className="field-group">
                  <label htmlFor={`material-precio-${item.key}`}>
                    Precio unitario del material {index + 1} *
                  </label>
                  <ColonesInput
                    id={`material-precio-${item.key}`}
                    value={item.precio}
                    onValueChange={(value) => cambiar(item.key, { precio: value })}
                    max={MAXIMO_MONTO}
                    required
                  />
                </div>
              </div>
            </fieldset>
          ))}
          <button
            type="button"
            className="button-secondary"
            disabled={materiales.length >= MAXIMO_MATERIALES}
            onClick={() => onChange([...materiales, crearMaterialDraft()])}
          >
            + Agregar otro material
          </button>
        </>
      )}
    </div>
  )
}
