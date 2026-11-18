import { Campo } from '../finanzas/components/CamposFinancieros'
import { texto } from '../finanzas/formValues'
import { OperacionForm } from '../finanzas/components/OperacionForm'
import type { Usuario, Rol } from './types'
import type { GuardarUsuario } from './hooks/useUsuarioEditor'

export function UsuarioForm({
  roles,
  usuario,
  actorId,
  onSave,
  onCancel,
  onPendingChange,
}: {
  roles: Rol[]
  usuario?: Usuario
  actorId: string
  onSave: (data: GuardarUsuario) => Promise<void>
  onCancel: () => void
  onPendingChange: (pending: boolean) => void
}) {
  const own = usuario?.id === actorId
  return (
    <OperacionForm
      label={usuario ? 'Guardar cambios de usuario' : 'Crear usuario'}
      hint="Los cambios de permisos cierran las sesiones de esa persona para aplicar los permisos nuevos."
      onCancel={onCancel}
      onPendingChange={onPendingChange}
      onSubmit={async (data) => {
        const password = String(data.get('password') ?? '')
        if (!usuario && new TextEncoder().encode(password).byteLength > 72)
          throw new Error('La contraseña no puede superar 72 bytes.')
        await onSave({
          nombreCompleto: texto(data, 'nombreCompleto'),
          email: texto(data, 'email'),
          rolId: own ? usuario!.rolId : texto(data, 'rolId'),
          ...(usuario ? { activo: own || data.has('activo') } : { password }),
        })
      }}
    >
      <Campo name="nombreCompleto" label="Nombre completo *">
        <input
          id="nombreCompleto"
          name="nombreCompleto"
          defaultValue={usuario?.nombreCompleto ?? ''}
          maxLength={150}
          required
          data-modal-autofocus
        />
      </Campo>
      <Campo name="email" label="Correo electrónico *">
        <input
          id="email"
          name="email"
          type="email"
          defaultValue={usuario?.email ?? ''}
          maxLength={150}
          required
          autoComplete="off"
        />
      </Campo>
      <Campo name="rolId" label="Rol *">
        <select id="rolId" name="rolId" defaultValue={usuario?.rolId ?? ''} required disabled={own}>
          <option value="">Selecciona un rol</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nombre}
            </option>
          ))}
        </select>
      </Campo>
      {usuario ? (
        <label className="financial-checkbox">
          <input type="checkbox" name="activo" defaultChecked={usuario.activo} disabled={own} />
          Usuario activo
        </label>
      ) : (
        <Campo name="password" label="Contraseña inicial *">
          <input
            id="password"
            name="password"
            type="password"
            minLength={12}
            maxLength={72}
            required
            autoComplete="new-password"
          />
          <small>Al menos 12 caracteres. Compártela por un medio privado.</small>
        </Campo>
      )}
    </OperacionForm>
  )
}
