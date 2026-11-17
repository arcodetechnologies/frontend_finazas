import { useState } from 'react'
import type { FormEvent } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import { useAuth } from '../hooks/useAuth'
import { useLoginCooldown } from '../hooks/useLoginCooldown'
import { ApiError } from '../../../shared/api/httpClient'

export function LoginForm() {
  const { signIn } = useAuth()
  const cooldown = useLoginCooldown()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting || cooldown.remainingSeconds > 0) return
    setError('')
    setIsSubmitting(true)
    try {
      await signIn({ email: email.trim(), password })
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 429) {
        cooldown.start(requestError.retryAfterSeconds ?? 60)
      }
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'No se pudo iniciar sesión. Inténtalo de nuevo.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form className="login-form" onSubmit={handleSubmit} aria-busy={isSubmitting}>
      <div className="field-group">
        <label htmlFor="email">Correo electrónico</label>
        <div className="login-input">
          <Icon name="mail" size={23} className="login-input-icon" />
          <input
            autoComplete="username"
            id="email"
            name="email"
            type="email"
            required
            maxLength={150}
            placeholder="nombre@ejemplo.com"
            value={email}
            disabled={isSubmitting}
            aria-describedby={error ? 'login-error' : undefined}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
      </div>
      <div className="field-group">
        <label htmlFor="password">Contraseña</label>
        <div className="login-input password-field">
          <Icon name="lock" size={23} className="login-input-icon" />
          <input
            autoComplete="current-password"
            id="password"
            name="password"
            required
            maxLength={128}
            type={showPassword ? 'text' : 'password'}
            placeholder="Escribe tu contraseña"
            value={password}
            disabled={isSubmitting}
            aria-describedby={error ? 'login-error' : undefined}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            className="password-toggle"
            type="button"
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={showPassword}
            onClick={() => setShowPassword(!showPassword)}
          >
            <Icon name={showPassword ? 'eyeOff' : 'eye'} size={23} />
          </button>
        </div>
      </div>
      <div className="login-assistance">
        <button
          type="button"
          className="login-help-button"
          aria-expanded={showHelp}
          aria-controls="login-help"
          onClick={() => setShowHelp(!showHelp)}
        >
          ¿Olvidaste tu contraseña?
        </button>
      </div>
      {showHelp && (
        <p className="login-help" id="login-help" role="status">
          Solicita a la persona administradora que restablezca tu contraseña para recuperar el
          acceso.
        </p>
      )}
      {error && (
        <p className="form-error" id="login-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="login-button"
        disabled={isSubmitting || cooldown.remainingSeconds > 0}
        type="submit"
      >
        {isSubmitting
          ? 'Ingresando…'
          : cooldown.remainingSeconds > 0
            ? `Espera ${cooldown.remainingSeconds} s`
            : 'Iniciar sesión'}
      </button>
    </form>
  )
}
