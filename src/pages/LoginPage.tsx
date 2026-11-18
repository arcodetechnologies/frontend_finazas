import { LoginForm } from '../features/auth/components/LoginForm'
import { useAuth } from '../features/auth/hooks/useAuth'
import { LoginIllustration } from '../features/auth/components/LoginIllustration'
import { Icon } from '../shared/ui/Icon'
import './LoginPage.css'

export function LoginPage() {
  const { notice } = useAuth()
  return (
    <main className="login-layout">
      <aside className="brand-panel">
        <div className="brand">
          <div aria-hidden="true" className="brand-mark">
            EF
          </div>
          <span>Easy Finanzas</span>
        </div>
        <div className="brand-content">
          <div className="brand-message">
            <p className="eyebrow">CONTROL FINANCIERO</p>
            <h1>
              Tu negocio, <br />
              en orden.
            </h1>
            <p className="brand-description">
              Una forma sencilla de mantener tus cuentas y tu trabajo bajo control.
            </p>
          </div>
          <LoginIllustration />
        </div>
        <p className="brand-footer">
          <Icon name="shield" size={30} />
          Claro, práctico y hecho para el día a día.
        </p>
      </aside>
      <section aria-labelledby="login-title" className="login-panel">
        <div className="login-card">
          <div className="login-heading">
            <p className="eyebrow">TE DAMOS LA BIENVENIDA</p>
            <h2 id="login-title">Inicia sesión</h2>
            <p>Ingresa tus datos para continuar a Easy Finanzas.</p>
          </div>
          {notice && (
            <p className="session-notice" role="status">
              {notice}
            </p>
          )}
          <LoginForm />
          <p className="login-note">
            Si no tienes acceso, solicita ayuda a la persona administradora.
          </p>
        </div>
      </section>
    </main>
  )
}
