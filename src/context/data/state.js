// Estado inicial e regras de ordenação partilhadas entre bootstrap e mutações.

export const EMPTY_DATA = {
  season: null,
  seasons: [],
  athletes: [],
  archivedAthletes: [],
  profiles: [],
  routines: [],
  overrides: [],
  jumpCatalog: [],
  skillGroups: [],
  skills: [],
  personalBests: [],
  personalBestHistory: [],
  personalBestColumns: [],
  competitionPbs: [],
  competitionPbHistory: [],
  seriesVersions: [],
  catalogError: '',
  skillCatalogError: '',
  personalBestsError: '',
  competitionPbsError: '',
}

export const bySortOrder = (a, b) =>
  (a.sort_order ?? 0) - (b.sort_order ?? 0)

export const byCode = (a, b) =>
  String(a.code ?? '').localeCompare(String(b.code ?? ''))

export const byCodePt = (a, b) =>
  String(a.code ?? '').localeCompare(String(b.code ?? ''), 'pt')

export const byLabel = (a, b) =>
  String(a.label ?? '').localeCompare(String(b.label ?? ''), 'pt')
