import { useAuth } from '../features/auth/hooks/useAuth'
import { isCotizacion } from '../features/cotizaciones/types'
import { useCotizacionEditor } from '../features/cotizaciones/hooks/useCotizacionEditor'
import { CotizacionDialog } from '../features/cotizaciones/components/CotizacionDialog'
import { useDirectorioFinanciero } from '../features/finanzas/hooks/useDirectorioFinanciero'
import { PaginaFinanciera } from '../features/finanzas/components/PaginaFinanciera'
import { DirectorioFinanciero } from '../features/finanzas/components/DirectorioFinanciero'
import { formatearMoneda } from '../shared/format/colones'
import { formatearFecha } from '../shared/format/fechas'

export function CotizacionesPage() {
  const { session } = useAuth()
  const token = session?.accessToken ?? ''
  const directory = useDirectorioFinanciero(token, '/cotizaciones', isCotizacion)
  const editor = useCotizacionEditor(token, directory, () => {})

  return (
    <PaginaFinanciera
      title="Cotizaciones"
      description="Prepara presupuestos con varios servicios y descarga un documento para tu cliente."
      newLabel="Nueva cotización"
      onNew={editor.newCotizacion}
      notice={editor.feedback}
    >
      <DirectorioFinanciero
        directory={directory}
        selectedId={editor.selected?.id}
        onSelect={editor.selectCotizacion}
        disabled={editor.isBusy}
        resumen="Total cotizado en el filtro"
        ariaLabel="Directorio de cotizaciones"
        columns={[
          { label: 'Cliente', kind: 'primary', value: (r) => r.nombreCliente },
          { label: 'Fecha', kind: 'date', value: (r) => formatearFecha(r.fecha) },
          { label: 'Válida hasta', kind: 'date', value: (r) => formatearFecha(r.validaHasta) },
          { label: 'Total', kind: 'money', value: (r) => formatearMoneda(r.montoTotal) },
        ]}
      />
      <CotizacionDialog editor={editor} token={token} />
    </PaginaFinanciera>
  )
}
