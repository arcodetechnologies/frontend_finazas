import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ListSkeleton } from '../../src/shared/ui/ListSkeleton'

it('muestra un estado de carga accesible con la cantidad de filas pedida', () => {
  const { container } = render(<ListSkeleton label="Cargando trabajos…" rows={3} columns={5} />)
  expect(screen.getByRole('status', { name: 'Cargando trabajos…' })).toBeVisible()
  expect(container.querySelectorAll('.list-skeleton-row')).toHaveLength(3)
  expect(container.querySelectorAll('.list-skeleton-cell')).toHaveLength(15)
})
