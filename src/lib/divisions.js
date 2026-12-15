// Divisões desportivas (TR e DMT). `Elite` é divisão, não escalão.

export const DIVISION_OPTIONS = [
  { value: '', label: 'A definir' },
  { value: '-', label: '— (Não compete)' },
  { value: 'B', label: 'Base' },
  { value: '1ª', label: '1.ª divisão' },
  { value: 'EJ', label: 'Elite Junior' },
  { value: 'E', label: 'Elite' },
]

const divisionResult = (key, code, label, shortBadge) => ({
  key,
  code,
  label,
  shortBadge,
  isProvisional: false,
  isElite: code === 'EJ' || code === 'E',
  competes: true,
})

const NO_DIVISION = {
  key: '-',
  code: '-',
  label: '—',
  shortBadge: '—',
  isProvisional: false,
  isElite: false,
  competes: false,
}

export function parseTeamSuffix(rawCode) {
  const match = String(rawCode ?? '')
    .trim()
    .match(/^(?:B|1[ªA])(\d+)$/i)
  return match ? match[1] : ''
}

export function parseDivision(rawCode, { eliteCohort } = {}) {
  const clean = String(rawCode ?? '').trim()
  if (['-', '_-', '—'].includes(clean)) return { ...NO_DIVISION }

  if (!clean) {
    return {
      key: 'Base',
      code: '',
      label: 'A Definir (Base por defeito)',
      shortBadge: 'A definir',
      isProvisional: true,
      isElite: false,
      competes: true,
    }
  }

  if (clean.includes('?')) {
    const isFirst = /1/.test(clean)
    return {
      key: isFirst ? '1ª' : 'Base',
      code: '',
      label: isFirst ? '1.ª Divisão (Provisório ?)' : 'Divisão Base (Provisório ?)',
      shortBadge: isFirst ? '1.ª?' : 'Base?',
      isProvisional: true,
      isElite: false,
      competes: true,
    }
  }

  const normalized = clean.toUpperCase().replace(/\s+/g, '')

  if (normalized === 'EJ') {
    return divisionResult('1ª', 'EJ', 'Elite Junior', 'Elite J')
  }

  if (normalized === 'E') {
    return eliteCohort === 'Elite Junior'
      ? divisionResult('1ª', 'EJ', 'Elite Junior', 'Elite J')
      : divisionResult('1ª', 'E', 'Elite', 'Elite')
  }

  if (normalized === 'A' || normalized === '1' || /^1[ªA]\d*$/.test(normalized)) {
    return divisionResult('1ª', '1ª', '1.ª Divisão', '1.ª')
  }

  return divisionResult('Base', 'B', 'Divisão Base', 'Base')
}

// Balde único para as contagens do topo: Elite > 1.ª > Base.
export function divisionBucket(athlete) {
  const divisions = [parseDivision(athlete?.tr1_raw), parseDivision(athlete?.dmt1_raw)]
  if (divisions.some((item) => item.isElite)) return 'elite'
  if (divisions.some((item) => item.key === '1ª')) return 'firstDivision'
  if (divisions.some((item) => item.key === 'Base' && item.competes)) return 'base'
  return null
}
