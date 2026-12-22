import { expect, it } from 'vitest'
import { radarAvion } from './radar'

it('lien radar : immatriculation nettoyée, jamais interprétée comme un chemin', () => {
  expect(radarAvion(' 6V-ONE ')).toBe('https://www.flightradar24.com/data/aircraft/6v-one')
  expect(radarAvion('A/../B?x')).toBe('https://www.flightradar24.com/data/aircraft/a%2F..%2Fb%3Fx')
})
