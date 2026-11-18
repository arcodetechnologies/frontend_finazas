import { useAuth } from '../hooks/useAuth'
import './SessionRecovery.css'

export function SessionRecovery() {
  const { isRestoring, restoreError, retryRestore, signOut } = useAuth()

  return (
    <main className="session-recovery" aria-labelledby="session-recovery-title">
      <section className="session-recovery-card">
        <p className="session-recovery-brand">Easy Finanzas</p>
        <h1 id="session-recovery-title">
          {isRestoring ? 'Verificando tu sesión' : 'No pudimos continuar'}
        </h1>
        {isRestoring ? (
          <p role="status">Un momento, estamos comprobando tu acceso.</p>
        ) : (
          <>
            <p role="alert">{restoreError}</p>
            <div className="session-recovery-actions">
              <button onClick={retryRestore}>Reintentar</button>
              <button className="session-recovery-exit" onClick={() => signOut()}>
                Ir al login
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  )
}
