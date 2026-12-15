import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { UseQueryResult } from '@tanstack/react-query'
import { QueryState } from './QueryState'

const q = (over: Partial<UseQueryResult<string[]>>) =>
  ({
    isPending: false,
    isError: false,
    isFetching: false,
    data: undefined,
    error: null,
    refetch: async () => ({}),
    ...over,
  }) as unknown as UseQueryResult<string[]>

describe('QueryState', () => {
  it('affiche le skeleton pendant le chargement (après le délai)', async () => {
    render(
      <QueryState query={q({ isPending: true })} skeleton={<p>squelette</p>}>
        {() => null}
      </QueryState>,
    )
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByText('squelette')).toBeInTheDocument()
  })

  it('affiche une erreur lisible et un bouton Réessayer', () => {
    render(
      <QueryState query={q({ isError: true, error: { code: '42501' } as never })} skeleton={null}>
        {() => null}
      </QueryState>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent("Vous n'avez pas les droits")
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeInTheDocument()
  })

  it("affiche l'état vide", () => {
    render(
      <QueryState query={q({ data: [] })} skeleton={null} isEmpty={(d) => d.length === 0} empty={<p>vide</p>}>
        {() => <p>données</p>}
      </QueryState>,
    )
    expect(screen.getByText('vide')).toBeInTheDocument()
  })

  it('affiche les données', () => {
    render(
      <QueryState query={q({ data: ['a'] })} skeleton={null}>
        {(d) => <p>{d.join(',')}</p>}
      </QueryState>,
    )
    expect(screen.getByText('a')).toBeInTheDocument()
  })
})
