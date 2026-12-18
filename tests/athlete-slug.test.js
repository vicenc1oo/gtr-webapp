import { describe, expect, it } from 'vitest'
import { athletePath, resolveAthlete } from '../src/lib/athlete'

const athletes = [
  { id: 'ef9f4d52-0654-41f8-a321-a09984fbf2b9', slug: 'pedro-vicencio', name: 'Pedro Vicêncio' },
  { id: 'a2', slug: 'pedro-vicencio-2', name: 'Pedro Vicêncio' },
  { id: 'a3', name: 'Sem Slug' },
]

describe('resolução de ginastas por slug ou UUID', () => {
  it('encontra pelo UUID interno', () => {
    expect(resolveAthlete(athletes, 'ef9f4d52-0654-41f8-a321-a09984fbf2b9')?.slug).toBe('pedro-vicencio')
    expect(resolveAthlete(athletes, 'a2')?.slug).toBe('pedro-vicencio-2')
  })

  it('encontra pelo slug legível', () => {
    expect(resolveAthlete(athletes, 'pedro-vicencio')?.id).toBe('ef9f4d52-0654-41f8-a321-a09984fbf2b9')
    expect(resolveAthlete(athletes, 'pedro-vicencio-2')?.id).toBe('a2')
  })

  it('devolve null para chaves inexistentes ou vazias', () => {
    expect(resolveAthlete(athletes, 'nao-existe')).toBeNull()
    expect(resolveAthlete(athletes, '')).toBeNull()
    expect(resolveAthlete(null, 'a2')).toBeNull()
  })

  it('gera o caminho canónico com slug e fallback ao UUID', () => {
    expect(athletePath(athletes[0])).toBe('/ginasta/pedro-vicencio')
    expect(athletePath(athletes[2])).toBe('/ginasta/a3')
    expect(athletePath(null)).toBe('/')
  })
})
