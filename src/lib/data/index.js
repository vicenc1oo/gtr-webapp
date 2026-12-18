// Camada de acesso a dados (Supabase). Os consumidores importam daqui,
// sem precisar de saber em que módulo cada operação vive.

export { fetchBootstrapData } from './bootstrap'
export { startNewSeason } from './seasons'
export {
  createPreset,
  insertAthlete,
  saveOverride,
  setAthleteArchived,
  updateAthlete,
  upsertProfile,
} from './athletes'
export { deleteJumpCatalog, saveJumpCatalog } from './jumpCatalog'
export {
  deletePersonalBestColumn,
  fetchPersonalBestHistoryForAthlete,
  savePersonalBest,
  savePersonalBestColumns,
} from './personalBests'
export {
  deleteCompetitionPb,
  fetchCompetitionPbHistoryForAthlete,
  saveCompetitionPb,
} from './competitionPbs'
export { deleteDmtPreset, saveDmtPreset } from './dmtRoutines'
export { buildTrPresetPayload, deleteTrPreset, saveTrPreset } from './trRoutines'
export {
  fetchAthleteSkillNotes,
  fetchAthleteSkills,
  saveAthleteSkillNote,
  saveAthleteSkills,
} from './athleteSkills'
export {
  archiveSkill,
  archiveSkillGroup,
  saveSkill,
  saveSkillGroup,
} from './skillCatalog'
