import { describe, expect, it } from 'vitest'
import {
  canStartNextSeason,
  currentSeason,
  currentSeasonStartYear,
  isPastSeason,
  nextSeasonLabel,
  seasonLabelFor,
  seasonStartDate,
  seasonStatus,
} from '../src/lib/seasons'

const season = (label, start_date, end_date) => ({ id: label, label, start_date, end_date })

describe('seasonLabelFor', () => {
  it('a época muda a 20 de agosto, não antes', () => {
    expect(seasonLabelFor(new Date('2026-08-19T12:00:00'))).toBe('2025/26')
    expect(seasonLabelFor(new Date('2026-08-20T00:00:00'))).toBe('2026/27')
  })

  it('mantém a época durante o ano civil seguinte, até 20/08', () => {
    expect(seasonLabelFor(new Date('2026-12-18T12:00:00'))).toBe('2026/27')
    expect(seasonLabelFor(new Date('2027-01-10T12:00:00'))).toBe('2026/27')
    expect(seasonLabelFor(new Date('2027-08-20T12:00:00'))).toBe('2027/28')
  })

  it('o sufixo do ano seguinte tem sempre dois dígitos', () => {
    expect(seasonLabelFor(new Date('2029-03-01T12:00:00'))).toBe('2028/29')
    expect(seasonLabelFor(new Date('2099-09-01T12:00:00'))).toBe('2099/00')
  })
})

describe('currentSeasonStartYear', () => {
  it('devolve o ano em que a época começou', () => {
    expect(currentSeasonStartYear(new Date('2026-08-19T23:59:00'))).toBe(2025)
    expect(currentSeasonStartYear(new Date('2026-08-20T00:00:00'))).toBe(2026)
    expect(currentSeasonStartYear(new Date('2026-12-18T12:00:00'))).toBe(2026)
  })
})

describe('nextSeasonLabel', () => {
  it('avança o rótulo da época', () => {
    expect(nextSeasonLabel('2026/27')).toBe('2027/28')
    expect(nextSeasonLabel('2027/28')).toBe('2028/29')
  })

  it('devolve null para rótulos inválidos', () => {
    expect(nextSeasonLabel('')).toBeNull()
    expect(nextSeasonLabel('2026-27')).toBeNull()
    expect(nextSeasonLabel(null)).toBeNull()
  })
})

describe('seasonStartDate', () => {
  it('nova época começa a 20 de agosto', () => {
    expect(seasonStartDate('2027/28')).toBe('2027-08-20')
    expect(seasonStartDate('2028/29')).toBe('2028-08-20')
  })
})

describe('seasonStatus', () => {
  const now = new Date('2026-11-27T12:00:00')

  it('passada: terminou antes de hoje', () => {
    expect(seasonStatus(season('2025/26', '2025-08-20', '2026-07-31'), now)).toBe('past')
  })

  it('corrente: já começou e ainda não terminou', () => {
    expect(seasonStatus(season('2026/27', '2026-09-01', '2027-07-31'), now)).toBe('current')
    // A 20 de agosto a nova época torna-se corrente sem intervenção.
    const agosto20 = new Date('2027-08-20T00:00:00')
    expect(seasonStatus(season('2027/28', '2027-08-20', '2028-07-31'), agosto20)).toBe('current')
    expect(seasonStatus(season('2026/27', '2026-09-01', '2027-07-31'), agosto20)).toBe('past')
  })

  it('em preparação: ainda não começou', () => {
    expect(seasonStatus(season('2027/28', '2027-08-20', '2028-07-31'), now)).toBe('upcoming')
  })

  it('isPastSeason espelha o estado "past"', () => {
    expect(isPastSeason(season('2025/26', '2025-08-20', '2026-07-31'), now)).toBe(true)
    expect(isPastSeason(season('2026/27', '2026-09-01', '2027-07-31'), now)).toBe(false)
  })
})

describe('currentSeason', () => {
  const list = [
    season('2025/26', '2025-08-20', '2026-07-31'),
    season('2026/27', '2026-09-01', '2027-07-31'),
    season('2027/28', '2027-08-20', '2028-07-31'),
  ]

  it('escolhe a mais recente que já começou', () => {
    const now = new Date('2026-11-27T12:00:00')
    expect(currentSeason(list, now)?.label).toBe('2026/27')
  })

  it('muda sozinha a 20 de agosto', () => {
    const agosto20 = new Date('2027-08-20T00:00:00')
    expect(currentSeason(list, agosto20)?.label).toBe('2027/28')
  })

  it('sem épocas começadas, usa a mais recente', () => {
    const now = new Date('2025-01-01T00:00:00')
    expect(currentSeason(list, now)?.label).toBe('2025/26')
    expect(currentSeason([], now)).toBeNull()
  })
})

describe('canStartNextSeason', () => {
  const list = [
    season('2026/27', '2026-09-01', '2027-07-31'),
  ]

  it('bloqueia antes de 15 de julho', () => {
    expect(canStartNextSeason(list, new Date('2027-07-14T23:00:00'))).toBe(false)
    expect(canStartNextSeason(list, new Date('2027-03-01T12:00:00'))).toBe(false)
  })

  it('disponibiliza a partir de 15 de julho', () => {
    expect(canStartNextSeason(list, new Date('2027-07-15T00:00:00'))).toBe(true)
    expect(canStartNextSeason(list, new Date('2027-08-19T12:00:00'))).toBe(true)
  })

  it('mantém-se disponível depois de 20/08 se a época nova não foi criada', () => {
    expect(canStartNextSeason(list, new Date('2027-09-10T12:00:00'))).toBe(true)
  })

  it('sem época não deixa iniciar nada', () => {
    expect(canStartNextSeason([], new Date('2027-07-15T00:00:00'))).toBe(false)
  })
})
