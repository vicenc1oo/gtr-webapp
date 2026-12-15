import { describe, expect, it } from 'vitest'
import {
  buildSyncPartnerMap,
  isExternalSync,
  nextSyncPairNumber,
  shortName,
} from '../src/lib/athleteTableView'

const athlete = (id, name, sex, trs, autoCategory = 'Iniciados', division = 'B') => ({
  id,
  name,
  sex,
  trs,
  autoCategory,
  tr1_raw: division,
})

const list = [
  athlete('1', 'Leonor Gomes', 'F', '1', 'Juvenis', 'B'),
  athlete('2', 'Maria Silva', 'F', '1', 'Juvenis', 'B'),
  athlete('3', 'Marta Alves', 'F', '2', 'Iniciados', 'B'),
  athlete('4', 'João Dias', 'M', '1', 'Juvenis', 'B'),
  athlete('5', 'Mariana Pereira', 'F', 'O', 'Juvenis', 'B'),
  athlete('6', 'Sem Par', 'F', '', 'Juvenis', 'B'),
  athlete('7', 'Só Par', 'F', '9', 'Juvenis', 'B'),
  // Mesmo número (1) mas outro escalão: NÃO faz par com os 1's de Juvenis.
  athlete('8', 'Alice Rocha', 'F', '1', 'Iniciados', 'B'),
  // Mesmo número (1), mesmo escalão mas outra divisão: a divisão não importa, faz par.
  athlete('9', 'Benedita Duarte', 'F', '1', 'Juvenis', '1ª'),
]

describe('isExternalSync', () => {
  it('marca "O", "o" e "0" como par fora do clube', () => {
    expect(isExternalSync('O')).toBe(true)
    expect(isExternalSync('o')).toBe(true)
    expect(isExternalSync('0')).toBe(true)
    expect(isExternalSync(' 0 ')).toBe(true)
    expect(isExternalSync('1')).toBe(false)
    expect(isExternalSync('')).toBe(false)
    expect(isExternalSync(null)).toBe(false)
  })
})

describe('shortName', () => {
  it('devolve primeiro nome + inicial do apelido', () => {
    expect(shortName('Leonor Gomes')).toBe('Leonor G.')
    expect(shortName('M Luísa Ribeiro M')).toBe('Luísa R.')
    expect(shortName('A Carolina G Gomes')).toBe('Carolina G.')
    expect(shortName('João')).toBe('João')
    expect(shortName('')).toBe('')
  })
})

describe('buildSyncPartnerMap', () => {
  it('associa parceiros do mesmo número, escalão e género (divisão não importa)', () => {
    const map = buildSyncPartnerMap(list)
    expect(map.get('1')).toEqual(['Maria S.', 'Benedita D.'])
    expect(map.get('2')).toEqual(['Leonor G.', 'Benedita D.'])
    expect(map.get('9')).toEqual(['Leonor G.', 'Maria S.'])
    expect(map.get('4')).toEqual([])
    expect(map.get('8')).toEqual([])
  })

  it('não trata "O" nem falta de par como par de clube', () => {
    const map = buildSyncPartnerMap(list)
    expect(map.has('5')).toBe(false)
    expect(map.has('6')).toBe(false)
  })

  it('aceita um formatador personalizado (nome completo)', () => {
    const map = buildSyncPartnerMap(list, (item) => item.name)
    expect(map.get('1')).toEqual(['Maria Silva', 'Benedita Duarte'])
  })
})

describe('nextSyncPairNumber', () => {
  it('sugere o próximo número dentro do género', () => {
    expect(nextSyncPairNumber(list, 'F')).toBe(10)
    expect(nextSyncPairNumber(list, 'M')).toBe(2)
  })

  it('começa em 1 quando não há pares', () => {
    expect(nextSyncPairNumber([athlete('1', 'A', 'F', '')], 'F')).toBe(1)
  })
})
