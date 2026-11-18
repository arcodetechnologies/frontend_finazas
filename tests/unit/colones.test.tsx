import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import {
  interpretarColones,
  mostrarMontoEditable,
  formatearColones,
} from '../../src/shared/format/colones'
import { ColonesInput } from '../../src/shared/ui/ColonesInput'
import { CuentaForm } from '../../src/features/cuentas/components/CuentaForm'

it.each([
  ['2000', '2000', '2.000'],
  ['2.000', '2000', '2.000'],
  ['2.000,50', '2000.5', '2.000,50'],
  ['₡ 2.000,50', '2000.5', '2.000,50'],
  ['2000.50', '2000.5', '2.000,50'],
  ['1.234.567,89', '1234567.89', '1.234.567,89'],
  ['0,05', '0.05', '0,05'],
  ['9.999.999.999,99', '9999999999.99', '9.999.999.999,99'],
  ['', '', ''],
])('interpreta %s sin cambiar el importe', (input, value, text) => {
  expect(interpretarColones(input)).toMatchObject({ value, text, error: '' })
})
it.each(['1,001', '-2000', '2e3', '2,000.50', '1.23.456', 'abc2000'])(
  'rechaza %s sin redondearlo ni convertirlo en otro monto',
  (input) => {
    expect(interpretarColones(input).value).toBeNull()
  },
)
it('usa puntos de miles y coma decimal también en los importes de consulta', () => {
  expect(formatearColones(2000.5)).toBe('₡2.000,50')
  expect(mostrarMontoEditable('2000.50')).toBe('2.000,50')
})
function Controlled() {
  const [value, setValue] = useState<string | null>('')
  return (
    <form aria-label="Pago">
      <label htmlFor="monto">Monto</label>
      <ColonesInput id="monto" name="monto" value={value} onValueChange={setValue} required />
      <button type="button" onClick={() => setValue('2000.50')}>
        Saldo completo
      </button>
    </form>
  )
}
it('agrupa mientras escribe y conserva el valor canónico al salir del campo', async () => {
  const user = userEvent.setup()
  render(<Controlled />)
  const input = screen.getByLabelText('Monto')
  await user.type(input, '2000,5')
  expect(input).toHaveValue('2.000,5')
  const form = screen.getByRole('form', { name: 'Pago' }) as HTMLFormElement
  expect(new FormData(form).get('monto')).toBe('2000.5')
  await user.tab()
  expect(input).toHaveValue('2.000,50')
  expect(new FormData(form).get('monto')).toBe('2000.5')
})
it('pega un importe ya formateado y admite cambios externos como pagar el saldo completo', async () => {
  const user = userEvent.setup()
  render(<Controlled />)
  const input = screen.getByLabelText('Monto')
  await user.click(input)
  await user.paste('₡ 1.234.567,89')
  expect(input).toHaveValue('1.234.567,89')
  expect(new FormData(screen.getByRole('form') as HTMLFormElement).get('monto')).toBe('1234567.89')
  await user.click(screen.getByRole('button', { name: 'Saldo completo' }))
  expect(input).toHaveValue('2.000,50')
})
it('permite editar en medio del monto sin enviar los puntos de miles', async () => {
  const user = userEvent.setup()
  render(<Controlled />)
  const input = screen.getByLabelText('Monto') as HTMLInputElement
  await user.type(input, '12345')
  expect(input).toHaveValue('12.345')
  input.setSelectionRange(2, 2)
  await user.keyboard('9')
  expect(input).toHaveValue('129.345')
  expect(input.selectionStart).toBe(3)
  expect(new FormData(screen.getByRole('form') as HTMLFormElement).get('monto')).toBe('129345')
})
it('un saldo inicial inválido no se guarda como apertura vacía ni se redondea', async () => {
  const user = userEvent.setup(),
    save = vi.fn()
  render(<CuentaForm pending={false} onSave={save} onCancel={vi.fn()} />)
  await user.type(screen.getByLabelText(/Nombre de la cuenta/), 'Caja de prueba')
  await user.type(screen.getByLabelText(/Saldo inicial/), '2000,999')
  await user.click(screen.getByRole('button', { name: 'Guardar cuenta' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('máximo dos decimales')
  expect(save).not.toHaveBeenCalled()
})
