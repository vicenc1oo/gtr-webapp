// Regras desportivas da aplicação. O histórico `rules.js` é mantido como
// fachada para não obrigar a alterar todos os importadores de uma só vez.
// A implementação está dividida por domínio nos módulos abaixo.

export {
  ageToCategory,
  birthYearToCategory,
  calculateAge,
  calculateAutoCategory,
  CATEGORIES,
} from './categories'
export {
  divisionBucket,
  DIVISION_OPTIONS,
  parseDivision,
  parseTeamSuffix,
} from './divisions'
export { cleanName, formatDate, initials, slugify } from './format'
export {
  CLEARED_SERIES,
  emptyElements,
  filterRoutines,
  findAthleteOverride,
  isClearedSeries,
  isTrRoutine,
  resolveDmtRoutine,
  resolveTrRoutine,
} from './routines'
export { getDmtMeta, getDmtPresets, getTrPresets } from './presets'
