import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../features/auth/hooks/useAuth'
import { Icon } from '../shared/ui/Icon'
import { ClientesConSaldo } from '../features/estadisticas/components/ClientesConSaldo'
import { ResumenIva } from '../features/estadisticas/components/ResumenIva'
import { useRemoteData } from '../shared/hooks/useRemoteData'
import { StatCards } from '../shared/ui/StatCards'
import {
  obtenerResumen,
  type ResumenFinanciero,
} from '../features/estadisticas/api/estadisticasApi'
import { formatearMoneda } from '../shared/format/colones'
import './DashboardPage.css'

// El User ve las cuentas sin el IVA apartado. Se reparte en proporción a cada saldo
// y la última cuenta ajusta el redondeo para que la suma cuadre con «Lo que tengo».
function cuentasSinIva(data: ResumenFinanciero | null): Record<string, number> {
  const efectivo = data?.saldoEfectivo ?? 0
  const bcr = data?.saldoBcr ?? 0
  const bac = data?.saldoBac ?? 0
  const mutual = data?.saldoMutual ?? 0
  const total = data?.totalCuentas ?? 0
  const neto = data?.loQueTengoSinIva ?? 0
  if (total === 0) return { efectivo, bcr, bac, mutual }
  const parte = (saldo: number) => Math.round(((saldo * neto) / total) * 100) / 100
  const netoEfectivo = parte(efectivo)
  const netoBcr = parte(bcr)
  const netoBac = parte(bac)
  return {
    efectivo: netoEfectivo,
    bcr: netoBcr,
    bac: netoBac,
    mutual: Math.round((neto - netoEfectivo - netoBcr - netoBac) * 100) / 100,
  }
}

export function DashboardPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const loadStats = useCallback((signal: AbortSignal) => obtenerResumen(token, signal), [token])
  const stats = useRemoteData(loadStats)

  const { user } = session!
  const isAdmin = user.rol === 'Admin'
  const cuentas = cuentasSinIva(stats.data)
  const firstName = user.nombreCompleto.trim().split(/\s+/)[0] || 'de nuevo'
  const [today] = useState(() => new Date())
  const date = new Intl.DateTimeFormat('es-CR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Costa_Rica',
  }).format(today)

  return (
    <main className="dashboard-main" id="main-content" tabIndex={-1}>
      <section className="dashboard-heading" aria-labelledby="dashboard-title">
        <div>
          <p className="eyebrow">VISTA GENERAL</p>
          <h1 id="dashboard-title">
            Hola, {firstName}
            <span className="greeting-dot">.</span>
          </h1>
          <p className="dashboard-date">{date}</p>
        </div>
        <span className="access-badge">
          <span />
          Acceso verificado
        </span>
      </section>

      <div className="dashboard-welcome">
        <div>
          <span className="welcome-tag">BIENVENIDO A EASY FINANZAS</span>
          <h2>
            Todo en su lugar.
            <br />
            Más claridad para tu negocio.
          </h2>
          <p>
            Este será tu punto de partida para consultar cuentas,
            <br className="desktop-break" /> trabajos y movimientos, sin perder de vista lo
            importante.
          </p>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <span className="art-ring ring-one" />
          <span className="art-ring ring-two" />
          <div className="art-card">
            <span className="art-card-label">MI NEGOCIO</span>
            <Icon name="chart" size={52} />
            <span className="art-card-line" />
            <span className="art-card-line short" />
          </div>
          <span className="art-check">
            <Icon name="check" size={22} />
          </span>
        </div>
      </div>

      <section aria-labelledby="summary-title">
        <div className="section-heading">
          <h2 id="summary-title">Tu resumen financiero</h2>
          <button className="text-button" onClick={stats.reload} disabled={stats.isLoading}>
            Actualizar resumen
          </button>
        </div>
        <div role="region" aria-label="Resumen financiero" aria-busy={stats.isLoading}>
          {isAdmin ? (
            <>
              <div className="dashboard-accounts">
                <StatCards
                  label="Saldos por cuenta"
                  isLoading={stats.isLoading}
                  error={stats.error}
                  onRetry={stats.reload}
                  items={[
                    {
                      label: 'Efectivo',
                      value: formatearMoneda(stats.data?.saldoEfectivo ?? 0),
                      icon: 'wallet',
                      tone: 'yellow',
                      detail: 'Disponible en cajas y efectivo',
                      format: 'currency',
                    },
                    {
                      label: 'BCR',
                      value: formatearMoneda(stats.data?.saldoBcr ?? 0),
                      icon: 'wallet',
                      tone: 'bcr',
                      detail: 'Disponible en cuentas BCR',
                      format: 'currency',
                    },
                    {
                      label: 'BAC',
                      value: formatearMoneda(stats.data?.saldoBac ?? 0),
                      icon: 'wallet',
                      tone: 'bac',
                      detail: 'Disponible en cuentas BAC',
                      format: 'currency',
                    },
                    {
                      label: 'Mutual',
                      value: formatearMoneda(stats.data?.saldoMutual ?? 0),
                      icon: 'wallet',
                      tone: 'mutual',
                      detail: 'Disponible en cuentas Mutual',
                      format: 'currency',
                    },
                    {
                      label: 'Total de cuentas',
                      value: formatearMoneda(stats.data?.totalCuentas ?? 0),
                      icon: 'wallet',
                      tone: 'total',
                      detail: 'Efectivo + BCR + BAC + Mutual',
                      format: 'currency',
                    },
                  ]}
                />
              </div>
              <section className="dashboard-credit-cards" aria-labelledby="credit-cards-title">
                <div className="section-heading">
                  <h2 id="credit-cards-title">Tarjetas de crédito</h2>
                </div>
                <StatCards
                  label="Saldos pendientes de tarjetas de crédito"
                  isLoading={stats.isLoading}
                  error={stats.error}
                  onRetry={stats.reload}
                  items={[
                    {
                      label: 'Crédito Mutual',
                      value: formatearMoneda(stats.data?.saldoPendienteTarjetaMutual ?? 0),
                      icon: 'wallet',
                      tone: 'amber',
                      detail: 'Total pendiente de pagar',
                      format: 'currency',
                    },
                  ]}
                />
              </section>
              <div className="dashboard-totals">
                <div className="section-heading">
                  <h2 id="business-summary-title">Resumen del negocio</h2>
                </div>
                <StatCards
                  label="Totales del negocio"
                  isLoading={stats.isLoading}
                  error={stats.error}
                  onRetry={stats.reload}
                  items={[
                    {
                      label: 'Total facturado',
                      value: formatearMoneda(stats.data?.totalFacturado ?? 0),
                      icon: 'chart',
                      tone: 'green',
                      detail: 'Total de cuentas + por cobrar de trabajos',
                      format: 'currency',
                    },
                    {
                      label: 'Total facturado sin IVA',
                      value: formatearMoneda(stats.data?.totalFacturadoSinIva ?? 0),
                      icon: 'chart',
                      tone: 'violet',
                      detail: 'Total facturado menos el IVA de trabajos válidos',
                      format: 'currency',
                    },
                    {
                      label: 'Por cobrar de trabajos',
                      value: formatearMoneda(stats.data?.porCobrar ?? 0),
                      icon: 'incoming',
                      tone: 'amber',
                      format: 'currency',
                    },
                    {
                      label: 'Por cobrar de préstamos',
                      value: formatearMoneda(stats.data?.prestamosPorCobrar ?? 0),
                      icon: 'incoming',
                      tone: 'violet',
                      detail: 'Saldo pendiente de préstamos activos',
                      format: 'currency',
                    },
                  ]}
                />
              </div>
              <ResumenIva
                token={token}
                isAdmin
                summary={stats.data}
                isLoading={stats.isLoading}
                error={stats.error}
                onRefresh={stats.reload}
                onReset={stats.replaceData}
              />
            </>
          ) : (
            <>
              <div className="dashboard-totals">
                <StatCards
                  label="Resumen visible para User"
                  isLoading={stats.isLoading}
                  error={stats.error}
                  onRetry={stats.reload}
                  items={[
                    {
                      label: 'Lo que tengo',
                      value: formatearMoneda(stats.data?.loQueTengoSinIva ?? 0),
                      icon: 'wallet',
                      tone: 'total',
                      detail: 'Total de cuentas menos el IVA por pagar',
                      format: 'currency',
                    },
                    {
                      label: 'Por cobrar de trabajos',
                      value: formatearMoneda(stats.data?.porCobrar ?? 0),
                      icon: 'incoming',
                      tone: 'amber',
                      format: 'currency',
                    },
                    {
                      label: 'Lo que tengo + por cobrar',
                      value: formatearMoneda(
                        (stats.data?.loQueTengoSinIva ?? 0) + (stats.data?.porCobrar ?? 0),
                      ),
                      icon: 'chart',
                      tone: 'green',
                      detail: 'Lo que tengo más el saldo por cobrar',
                      format: 'currency',
                    },
                    {
                      label: 'Crédito Mutual',
                      value: formatearMoneda(stats.data?.saldoPendienteTarjetaMutual ?? 0),
                      icon: 'wallet',
                      tone: 'red',
                      detail: 'Gastado en la tarjeta Mutual',
                      format: 'currency',
                    },
                  ]}
                />
              </div>
              <section aria-labelledby="user-accounts-title">
                <div className="section-heading">
                  <h2 id="user-accounts-title">Cuentas</h2>
                </div>
                <div className="dashboard-totals">
                  <StatCards
                    label="Saldos por cuenta"
                    isLoading={stats.isLoading}
                    error={stats.error}
                    onRetry={stats.reload}
                    items={[
                      {
                        label: 'Efectivo',
                        value: formatearMoneda(cuentas.efectivo),
                        icon: 'wallet',
                        tone: 'yellow',
                        detail: 'Disponible en cajas y efectivo',
                        format: 'currency',
                      },
                      {
                        label: 'BCR',
                        value: formatearMoneda(cuentas.bcr),
                        icon: 'wallet',
                        tone: 'bcr',
                        detail: 'Disponible en cuentas BCR',
                        format: 'currency',
                      },
                      {
                        label: 'BAC',
                        value: formatearMoneda(cuentas.bac),
                        icon: 'wallet',
                        tone: 'bac',
                        detail: 'Disponible en cuentas BAC',
                        format: 'currency',
                      },
                      {
                        label: 'Mutual',
                        value: formatearMoneda(cuentas.mutual),
                        icon: 'wallet',
                        tone: 'mutual',
                        detail: 'Disponible en cuentas Mutual',
                        format: 'currency',
                      },
                    ]}
                  />
                </div>
              </section>
            </>
          )}
        </div>
        {isAdmin && (
          <p className="summary-note">
            Los saldos incluyen únicamente cuentas activas. Puedes asignar el grupo desde{' '}
            <Link to="/cuentas">Organizar cuentas</Link>. Si un grupo todavía no tiene cuentas,
            aparece en cero. Los totales son acumulados y excluyen registros anulados.
          </p>
        )}
      </section>

      {isAdmin && <ClientesConSaldo token={token} />}
      <footer className="dashboard-footer">
        <span>Easy Finanzas</span>
        <span>Un día a la vez. Cada cuenta en orden.</span>
      </footer>
    </main>
  )
}
