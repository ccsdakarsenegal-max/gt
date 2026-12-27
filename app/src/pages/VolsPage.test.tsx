import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import { volsService } from '@/services/vols.service'
import { VOL } from '@/test/vol'
import { VolsPage } from './VolsPage'

const ouvrir = (adresse: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[adresse]}>
        <VolsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(volsService, 'suivis').mockResolvedValue([{ ...VOL, indicatif: 'DIRECT' }])
  vi.spyOn(volsService, 'periode').mockResolvedValue([
    { ...VOL, id: '1', indicatif: 'ATT', phase: 'Atterri' },
    { ...VOL, id: '2', indicatif: 'ANN', phase: 'Annulé' },
  ])
})

it('passe de « En cours » au mois puis au mois précédent, et revient', async () => {
  const u = userEvent.setup()
  ouvrir('/vols')
  await screen.findByText('DIRECT')
  expect(volsService.periode).not.toHaveBeenCalled()

  await u.click(screen.getByRole('radio', { name: 'Jour' }))
  await u.click(screen.getByRole('radio', { name: 'Mois' }))
  await screen.findByText('ATT')
  expect(screen.queryByText('DIRECT')).toBeNull()

  await u.click(screen.getByRole('radio', { name: 'En cours' }))
  await screen.findByText('DIRECT')
})

it('demande le mois voisin et garde le filtre d’état', async () => {
  const u = userEvent.setup()
  ouvrir('/vols?vue=mois&jour=2026-12-15&etat=annule')
  await screen.findByText('ANN')
  expect(screen.queryByText('ATT')).toBeNull()
  expect(volsService.periode).toHaveBeenLastCalledWith({ du: '2026-12-01', au: '2026-12-31' })
  await u.click(screen.getByRole('button', { name: 'Précédent' }))
  expect(volsService.periode).toHaveBeenLastCalledWith({ du: '2026-11-01', au: '2026-11-30' })
  await screen.findByText('ANN')
  expect(screen.queryByText('ATT')).toBeNull()
})
