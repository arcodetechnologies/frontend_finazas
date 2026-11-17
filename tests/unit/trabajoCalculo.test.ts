import { expect, it } from 'vitest'
import { calcularVistaPrevia } from '../../src/features/trabajos/types'

it.each([
  [0.01, 604.5, 0, { subtotal: 10.08, montoIva: 0, montoTotal: 10.08 }],
  [1, 77.5, 13, { subtotal: 77.5, montoIva: 10.08, montoTotal: 87.58 }],
  [2.3, 1000, 13, { subtotal: 2500, montoIva: 325, montoTotal: 2825 }],
  [0.59, 999.99, 13, { subtotal: 983.32, montoIva: 127.83, montoTotal: 1111.15 }],
])(
  'redondea igual que el backend para %s horas, tarifa %s e IVA %s',
  (horas, tarifa, iva, expected) => {
    expect(calcularVistaPrevia(horas, tarifa, iva)).toEqual(expected)
  },
)

it.each([
  [2.6, 1000, 0],
  [1, 1.001, 0],
  [1, 1000, 13.001],
  [999999.59, 9999999999.99, 100],
  [0.01, 0.01, 0],
  [Infinity, 1000, 0],
])(
  'no muestra una vista previa de datos inválidos o fuera de rango: %s, %s, %s',
  (horas, tarifa, iva) => {
    expect(calcularVistaPrevia(horas, tarifa, iva)).toBeNull()
  },
)
