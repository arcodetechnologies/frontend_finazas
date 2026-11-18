import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { CotizacionDocumento } from '../../src/features/cotizaciones/components/CotizacionDocumento'
import {
  referenciaCotizacion,
  resumirServicios,
} from '../../src/features/cotizaciones/documentoCotizacion'
import type { Cotizacion } from '../../src/features/cotizaciones/types'

const quote: Cotizacion = {
  id: '12345678-abcd-4000-8000-000000000001',
  clienteId: 'cliente-1',
  nombreCliente: 'Constructora Los Pinos',
  fecha: '2026-11-17',
  validezDias: 15,
  validaHasta: '2026-12-02',
  porcentajeIva: 13,
  subtotal: 133750,
  montoTotal: 151137.5,
  notasInternas: 'NOTA INTERNA PRIVADA',
  terminosCondiciones: 'Ejecución según disponibilidad.',
  fechaRegistro: '2026-11-17T15:00:00Z',
  items: [
    {
      id: '1',
      equipo: 'BackHoe',
      descripcion: 'Excavación del terreno.',
      cantidadHoras: 2.3,
      tarifaPorHora: 20000,
      monto: 50000,
    },
    {
      id: '2',
      equipo: 'BackHoe',
      descripcion: 'Nivelación del terreno.',
      cantidadHoras: 1.45,
      tarifaPorHora: 20000,
      monto: 35000,
    },
    {
      id: '3',
      equipo: 'Vagoneta',
      descripcion: 'Transporte de materiales.',
      cantidadHoras: 3.15,
      tarifaPorHora: 15000,
      monto: 48750,
    },
  ],
}

it('suma horas y minutos por servicio y conserva importes y referencia del documento', () => {
  expect(referenciaCotizacion(quote)).toBe('COT-20261117-12345678')
  expect(resumirServicios(quote.items)).toEqual([
    { equipo: 'BackHoe', minutos: 255, monto: 85000 },
    { equipo: 'Vagoneta', minutos: 195, monto: 48750 },
  ])
})

it('presenta logo, tabla por servicio, horas agrupadas, IVA y total sin notas internas', () => {
  render(<CotizacionDocumento cotizacion={quote} />)
  expect(screen.getByRole('img', { name: 'PIS Movimientos de tierra' })).toHaveAttribute(
    'src',
    '/brand/pis-logo.png',
  )
  const rows = within(screen.getByRole('table')).getAllByRole('row')
  expect(rows).toHaveLength(4)
  expect(rows[1]).toHaveTextContent('Excavación del terreno.')
  expect(rows[1]).toHaveTextContent('2 h 30 min')
  expect(rows[2]).toHaveTextContent('1 h 45 min')
  expect(screen.getByText('4 h 15 min')).toBeInTheDocument()
  expect(screen.getByText('7 h 30 min')).toBeInTheDocument()
  expect(screen.getByText('IVA (13%)')).toBeInTheDocument()
  expect(screen.getByText('₡17.387,50')).toBeInTheDocument()
  expect(screen.getByText('₡151.137,50')).toBeInTheDocument()
  expect(screen.getByText('Ejecución según disponibilidad.')).toBeInTheDocument()
  expect(screen.queryByText('NOTA INTERNA PRIVADA')).not.toBeInTheDocument()
})

it('no muestra una fila de IVA cuando la cotización no lo aplica', () => {
  render(
    <CotizacionDocumento cotizacion={{ ...quote, porcentajeIva: 0, montoTotal: quote.subtotal }} />,
  )
  expect(screen.queryByText(/IVA/)).not.toBeInTheDocument()
  expect(screen.getByRole('region', { name: 'Resumen de importes' })).toHaveTextContent(
    '₡133.750,00',
  )
})
