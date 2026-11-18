import { useState } from 'react'
import type { FormEvent } from 'react'
import type { Cliente, GuardarCliente } from '../types'

export function ClienteForm({
  cliente,
  onSave,
  onCancel,
}: {
  cliente?: Cliente
  onSave: (data: GuardarCliente) => Promise<void>
  onCancel?: () => void
}) {
  const [name, setName] = useState(cliente?.nombreCompleto ?? '')
  const [phone, setPhone] = useState(cliente?.telefono ?? '')
  const [email, setEmail] = useState(cliente?.correo ?? '')
  const [address, setAddress] = useState(cliente?.direccion ?? '')
  const [notes, setNotes] = useState(cliente?.notas ?? '')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    setError('')
    if (!name.trim()) {
      setError('El nombre es obligatorio.')
      return
    }
    const cleanPhone = phone.replace(/[\s()-]/g, '')
    if (!/^(?:\+?506)?[0-9]{8}$/.test(cleanPhone)) {
      setError('Ingresa un teléfono de Costa Rica de 8 dígitos, con +506 opcional.')
      return
    }
    setIsSaving(true)
    try {
      await onSave({
        nombreCompleto: name.trim(),
        telefono: phone.trim(),
        correo: email.trim() || null,
        direccion: address.trim() || null,
        notas: notes.trim() || null,
      })
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : 'No pudimos guardar el cliente.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form className="cliente-form" onSubmit={handleSubmit} aria-busy={isSaving}>
      <p className="form-hint">
        Los campos con <span aria-label="asterisco">*</span> son obligatorios.
      </p>
      <fieldset disabled={isSaving}>
        <div className="field-group">
          <label htmlFor="cliente-nombre">Nombre completo o empresa *</label>
          <input
            id="cliente-nombre"
            data-modal-autofocus
            name="nombreCompleto"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={150}
            required
            placeholder="Ej. Constructora Los Pinos"
          />
        </div>
        <div className="field-group">
          <label htmlFor="cliente-telefono">Teléfono *</label>
          <input
            id="cliente-telefono"
            name="telefono"
            autoComplete="tel"
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            maxLength={20}
            required
            placeholder="+506 8888 8888"
            aria-describedby="phone-hint"
          />
          <small id="phone-hint">Número de Costa Rica, con +506 opcional.</small>
        </div>
        <div className="field-group">
          <label htmlFor="cliente-correo">
            Correo electrónico <span>Opcional</span>
          </label>
          <input
            id="cliente-correo"
            name="correo"
            autoComplete="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            maxLength={100}
            placeholder="contacto@ejemplo.com"
          />
        </div>
        <div className="field-group">
          <label htmlFor="cliente-direccion">
            Dirección <span>Opcional</span>
          </label>
          <textarea
            id="cliente-direccion"
            name="direccion"
            autoComplete="street-address"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            maxLength={250}
            rows={2}
            placeholder="Ubicación o referencia de entrega"
          />
        </div>
        <div className="field-group">
          <label htmlFor="cliente-notas">
            Notas internas <span>Opcional</span>
          </label>
          <textarea
            id="cliente-notas"
            name="notas"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Información que te ayude en el próximo trabajo"
          />
        </div>
      </fieldset>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        {onCancel && (
          <button className="button-secondary" type="button" onClick={onCancel} disabled={isSaving}>
            Cancelar
          </button>
        )}
        <button className="button-primary" type="submit" disabled={isSaving}>
          {isSaving ? 'Guardando…' : cliente ? 'Guardar cambios' : 'Agregar cliente'}
        </button>
      </div>
    </form>
  )
}
