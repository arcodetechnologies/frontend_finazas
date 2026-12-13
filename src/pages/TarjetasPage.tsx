import { useAuth } from '../features/auth/hooks/useAuth'
import { useDirectorioFinanciero } from '../features/finanzas/hooks/useDirectorioFinanciero'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { StatCards } from '../shared/ui/StatCards'
import { formatearMoneda } from '../shared/format/colones'
import { isConsumo } from '../features/tarjetas/types'
import { useConsumoEditor } from '../features/tarjetas/hooks/useConsumoEditor'
import { ConsumosDirectory } from '../features/tarjetas/components/ConsumosDirectory'
import { ConsumoDialog } from '../features/tarjetas/components/ConsumoDialog'

import { useCatalogoTarjetas } from '../features/tarjetas/hooks/useCatalogoTarjetas'
import { useTarjetaCreditoEditor } from '../features/tarjetas/hooks/useTarjetaCreditoEditor'
import { TarjetasCreditoDirectory } from '../features/tarjetas/components/TarjetasCreditoDirectory'
import { TarjetaCreditoDialog } from '../features/tarjetas/components/TarjetaCreditoDialog'

export function TarjetasPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const isAdmin = session?.user.rol === 'Admin'
  const directory = useDirectorioFinanciero(token, '/tarjetas', isConsumo)
  const catalogo = useCatalogoTarjetas(token)
  const editor = useConsumoEditor(token, directory, catalogo.reload)
  const tarjetaEditor = useTarjetaCreditoEditor(token, () => {
    catalogo.reload()
    directory.reload()
  })

  return (
    <PaginaFinanciera
      title="Tarjetas de crédito"
      description="Consulta los gastos pendientes. Cuando pagues una tarjeta, reinicia sus gastos para empezar otro período."
      newLabel="Nuevo consumo"
      onNew={() => {
        catalogo.reload()
        editor.newConsumo()
      }}
      notice={editor.feedback}
    >
      <TarjetasCreditoDirectory catalogo={catalogo} editor={tarjetaEditor} isAdmin={isAdmin} />
      <StatCards
        label="Saldo pendiente por tarjeta"
        isLoading={directory.isLoading || catalogo.isLoading}
        error={directory.error || catalogo.error}
        onRetry={() => {
          catalogo.reload()
          directory.reload()
        }}
        items={(catalogo.data ?? [])
          .filter((t) => !t.eliminada || (directory.data?.totales?.[t.codigo] ?? 0) > 0)
          .map((t) => ({
            key: t.id,
            label: `${t.nombre}${t.eliminada ? ' (eliminada)' : ''}`,
            value: formatearMoneda(directory.data?.totales?.[t.codigo] ?? 0),
            icon: 'wallet' as const,
            tone: 'mint' as const,
          }))}
      />
      <ConsumosDirectory editor={editor} isAdmin={isAdmin} tarjetas={catalogo.data ?? []} />
      <ConsumoDialog editor={editor} isAdmin={isAdmin} catalogo={catalogo} />
      <TarjetaCreditoDialog editor={tarjetaEditor} />
    </PaginaFinanciera>
  )
}
