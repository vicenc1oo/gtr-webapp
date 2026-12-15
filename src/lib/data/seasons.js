// Transição de épocas: a RPC (security definer, só admin) cria a época
// seguinte — início a 20 de agosto — e copia os ginastas ativos da época
// mais recente. Devolve { season_id, label, start_date, end_date, copied }.

import { requireSupabase } from './errors'

export async function startNewSeason() {
  const supabase = requireSupabase()
  const { data, error } = await supabase.rpc('start_new_season')
  if (error) throw new Error(error.message || 'Não foi possível iniciar a nova época.')
  return data
}
