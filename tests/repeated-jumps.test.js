import { describe, expect, it } from 'vitest'
import { applyDmtDifficulties } from '../src/lib/dmtDifficulty'
import { repeatedJumpIndexes } from '../src/lib/repeatedJumps'
import { applyTrDifficulties, trJumpIdentity } from '../src/lib/trDifficulty'
import { sumSeriesDifficulty } from '../src/lib/difficulty'
import { sumDmtSeriesDifficulty } from '../src/lib/dmtDifficulty'

// Regra: a 2.ª ocorrência do mesmo salto na série vale DD 0, salvo
// confirmação do treinador de que não é repetição (ex.: 4-o atrás vs 4-o
// frente são saltos diferentes).

describe('repeatedJumpIndexes', () => {
  it('marca a 2.ª ocorrência em diante', () => {
    const identity = (element) => element.code
    const indexes = repeatedJumpIndexes(
      [{ code: 'a' }, { code: 'b' }, { code: 'a' }, { code: 'a' }],
      identity,
    )
    expect([...indexes]).toEqual([2, 3])
  })

  it('ignora elementos sem identidade', () => {
    const indexes = repeatedJumpIndexes([{ code: '' }, { code: '' }], (element) => element.code)
    expect([...indexes]).toEqual([])
  })
})

describe('identidade TR', () => {
  it('códigos iguais sem distinção são repetição', () => {
    expect(trJumpIdentity({ code: '4-o' })).toBe(trJumpIdentity({ code: '4-o' }))
  })

  it('direção explícita distingue saltos', () => {
    expect(trJumpIdentity({ code: '4-o', direction: 'back' })).not.toBe(
      trJumpIdentity({ code: '4-o', direction: 'front' }),
    )
  })

  it('direção inferida do nome distingue saltos (4-o atrás vs frente)', () => {
    expect(trJumpIdentity({ code: '4-o', name: 'Mortal Atrás Engrupado' })).not.toBe(
      trJumpIdentity({ code: '4-o', name: 'Mortal à Frente Engrupado' }),
    )
  })
})

describe('applyTrDifficulties com repetições', () => {
  it('a 2.ª ocorrência fica a 0, com aviso e valor guardado', () => {
    const elements = applyTrDifficulties([
      { code: '4-o', name: 'Mortal Atrás Engrupado' },
      { code: '4-o', name: 'Mortal Atrás Engrupado' },
    ], [])
    expect(elements[0].dd).toBe('0.5')
    expect(elements[0].isRepeated).toBe(false)
    expect(elements[1].dd).toBe('0')
    expect(elements[1].isRepeated).toBe(true)
    expect(elements[1].ddBeforeRepeat).toBe('0.5')
  })

  it('a confirmação repõe a DD do salto', () => {
    const elements = applyTrDifficulties([
      { code: '4-o', name: 'Mortal Atrás Engrupado' },
      { code: '4-o', name: 'Mortal Atrás Engrupado', repeatConfirmed: true },
    ], [])
    expect(elements[1].dd).toBe('0.5')
    expect(elements[1].isRepeated).toBe(true)
    expect(elements[1].ddBeforeRepeat).toBeUndefined()
  })

  it('4-o atrás e 4-o frente NÃO são repetição', () => {
    const elements = applyTrDifficulties([
      { code: '4-o', name: 'Mortal Atrás Engrupado' },
      { code: '4-o', name: 'Mortal à Frente Engrupado' },
    ], [])
    expect(elements[0].dd).toBe('0.5')
    expect(elements[1].dd).toBe('0.5')
  })

  it('salto manual repetido também conta 0 (a saída é a confirmação)', () => {
    const elements = applyTrDifficulties([
      { code: 'Xy', dd: '0.4' },
      { code: 'Xy', dd: '0.4' },
    ], [])
    expect(elements[0].dd).toBe('0.4')
    expect(elements[1].dd).toBe('0')
    expect(elements[1].ddBeforeRepeat).toBe('0.4')
  })

  it('a soma da série desce com a repetição', () => {
    const elements = applyTrDifficulties([
      { code: '4-o', name: 'Mortal Atrás Engrupado' },
      { code: '4-o', name: 'Mortal Atrás Engrupado' },
    ], [])
    expect(sumSeriesDifficulty(elements)).toBe('0.5')
  })
})

describe('applyDmtDifficulties com repetições', () => {
  it('entrada e saída com o mesmo código: a saída fica a 0', () => {
    const elements = applyDmtDifficulties([
      { key: 'mount', code: '8--o' },
      { key: 'spotter', code: '4-/' },
      { key: 'dismount', code: '8--o' },
    ])
    expect(elements[0].dd).toBe('2')
    expect(elements[2].dd).toBe('0')
    expect(elements[2].isRepeated).toBe(true)
    expect(elements[2].ddBeforeRepeat).toBe('2')
  })

  it('confirmação repõe a DD e limpa o valor guardado', () => {
    const elements = applyDmtDifficulties([
      { key: 'mount', code: '8--o' },
      { key: 'dismount', code: '8--o', repeatConfirmed: true },
    ])
    expect(elements[1].dd).toBe('2')
    expect(elements[1].ddBeforeRepeat).toBeUndefined()
  })

  it('a soma da passagem desce com a repetição', () => {
    const elements = applyDmtDifficulties([
      { key: 'mount', code: '4-o' },
      { key: 'dismount', code: '4-o' },
    ])
    expect(sumDmtSeriesDifficulty(elements)).toBe('0.5')
  })
})

describe('round-trip da confirmação (gravar e reabrir)', () => {
  it('a confirmação sobrevive ao ciclo gravar → reabrir no catálogo', () => {
    const first = applyTrDifficulties([
      { code: '4-o', name: 'Mortal Atrás Engrupado' },
      { code: '4-o', name: 'Mortal Atrás Engrupado', repeatConfirmed: true },
    ], [])

    // Gravação: os campos que vão para a BD (o bug era descartar o flag).
    const saved = first.map((element) => ({
      name: element.name,
      code: element.code,
      dd: element.dd,
      direction: element.direction,
      repeatConfirmed: element.repeatConfirmed === true,
      ddBeforeRepeat: element.ddBeforeRepeat || '',
    }))

    // Reabrir no catálogo: cloneElements + apply, tal como fromRoutine faz.
    const reopened = applyTrDifficulties(
      Array.from({ length: 10 }, (_, index) => ({
        name: saved[index]?.name || '',
        code: saved[index]?.code || '',
        dd: saved[index]?.dd || '',
        direction: saved[index]?.direction || '',
        repeatConfirmed: saved[index]?.repeatConfirmed === true,
        ddBeforeRepeat: saved[index]?.ddBeforeRepeat || '',
      })),
      [],
    )
    expect(reopened[0].dd).toBe('0.5')
    expect(reopened[1].dd).toBe('0.5')
    expect(reopened[1].isRepeated).toBe(true)
  })
})
