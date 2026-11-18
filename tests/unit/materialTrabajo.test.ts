import { expect, it } from 'vitest'
import {
  agregarMaterialVistaPrevia,
  agregarMaterialesVistaPrevia,
} from '../../src/features/trabajos/calculoMaterialTrabajo'
import { calcularVistaPrevia, calcularVistaPreviaViajes } from '../../src/features/trabajos/types'

it('suma el material al cobro por viaje y por hora antes de aplicar el IVA', () => {
  expect(agregarMaterialVistaPrevia(calcularVistaPreviaViajes(5, 20000, 13), 10, 5000, 13)).toEqual(
    {
      subtotalServicio: 100000,
      subtotalMaterial: 50000,
      subtotal: 150000,
      montoIva: 19500,
      montoTotal: 169500,
    },
  )
  expect(
    agregarMaterialVistaPrevia(calcularVistaPrevia(2.3, 20000, 13), 10, 5000, 13)?.montoTotal,
  ).toBe(113000)
})
it('redondea los céntimos del material y aplica IVA a la suma completa', () => {
  expect(
    agregarMaterialVistaPrevia(calcularVistaPreviaViajes(1, 0.02, 13), 1, 0.02, 13)?.montoTotal,
  ).toBe(0.05)
  expect(
    agregarMaterialVistaPrevia(calcularVistaPrevia(1, 1, 0), 4.5, 0.01, 0)?.subtotalMaterial,
  ).toBe(0.05)
})
it('rechaza importes combinados fuera de rango, cantidades inválidas y materiales cuyo importe redondea a cero', () => {
  const base = calcularVistaPrevia(1, 1, 0)
  expect(agregarMaterialVistaPrevia(base, 1.001, 1, 0)).toBeNull()
  expect(agregarMaterialVistaPrevia(base, 0.01, 0.01, 0)).toBeNull()
  expect(agregarMaterialVistaPrevia(base, 0, 1, 0)).toBeNull()
  expect(agregarMaterialVistaPrevia(base, Infinity, 1, 0)).toBeNull()
  expect(
    agregarMaterialVistaPrevia(calcularVistaPrevia(1, 5000000000, 0), 1, 5000000000, 0),
  ).toBeNull()
})

it('suma varios materiales por separado y respeta el límite de renglones', () => {
  const base = calcularVistaPreviaViajes(5, 20000, 13)
  const materiales = [
    { cantidad: 10, precioUnitario: 5000 },
    { cantidad: 2, precioUnitario: 8000 },
  ]
  expect(agregarMaterialesVistaPrevia(base, materiales, 13)?.montoTotal).toBe(187580)
  expect(agregarMaterialesVistaPrevia(base, materiales.slice(1), 13)?.montoTotal).toBe(131080)
  expect(
    agregarMaterialesVistaPrevia(
      base,
      Array.from({ length: 21 }, () => materiales[0]),
      13,
    ),
  ).toBeNull()
})
