import { describe, expect, it } from 'vitest'
import dmtNames from '../src/data/dmt-names.json'
import { resolveTrName } from '../src/lib/trDifficulty'

describe('nomes de saltos partilhados entre DMT e TR', () => {
  it('resolve todos os códigos do ficheiro DMT', () => {
    const missing = dmtNames.filter((entry) => !resolveTrName(entry.code))
    expect(missing.map((entry) => entry.code)).toEqual([])
  })

  it('mantém os nomes específicos de TR quando o código coincide', () => {
    expect(resolveTrName('4-o')).toBe('Mortal Atrás Engrupado')
    expect(resolveTrName('4-/')).toBe('Mortal Atrás Empranchado')
    expect(resolveTrName('8--o')).toBe('Duplo Mortal Atrás Engrupado')
  })

  it('resolve os nomes importados do DMT', () => {
    expect(resolveTrName('44')).toBe('Double Full')
    expect(resolveTrName('12--1o')).toBe('Triffis Engrupado')
    expect(resolveTrName('16----o')).toBe('Quádruplo mortal Engrupado')
  })
})
