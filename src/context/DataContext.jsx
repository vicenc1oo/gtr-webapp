import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { useAuth } from './AuthContext'
import { useBootstrap } from '../hooks/useBootstrap'
import { useDataMutations } from '../hooks/useDataMutations'
import { isPastSeason } from '../lib/seasons'

const DataContext = createContext(null)

// Mutações que escrevem em dados de uma época. Numa época histórica (já
// terminada) a app é só de leitura: a UI esconde os controlos e, por
// segurança, as próprias mutações recusam-se a correr.
const SEASON_SCOPED_MUTATIONS = [
  'updateAthlete',
  'insertAthlete',
  'archiveAthlete',
  'restoreAthlete',
  'updateProfile',
  'saveOverride',
  'createPreset',
  'saveDmtPreset',
  'deleteDmtPreset',
  'saveTrPreset',
  'deleteTrPreset',
  'savePersonalBest',
]

export function DataProvider({ children }) {
  const { user, role, canEdit } = useAuth()
  const [seasonId, setSeasonId] = useState('')
  const { data, setData, loading, error, refresh } = useBootstrap({
    userId: user?.id,
    role,
    seasonId,
  })
  const mutations = useDataMutations({ season: data.season, setData })

  const selectSeason = useCallback((id) => setSeasonId(id), [])

  // Épocas em preparação (antes de 20/08) são editáveis para se poderem
  // preencher; épocas terminadas são histórico.
  const seasonOpen = Boolean(data.season && !isPastSeason(data.season))
  const editable = Boolean(canEdit && seasonOpen)

  // O bloqueio de época histórica aplica-se a qualquer papel: o ginasta
  // também grava os seus PBs quando a época está aberta.
  const guardedMutations = useMemo(() => {
    if (seasonOpen) return mutations
    const guard = () => () => Promise.reject(new Error('Épocas terminadas são só de leitura.'))
    return Object.fromEntries(
      Object.entries(mutations).map(([name, fn]) => [
        name,
        SEASON_SCOPED_MUTATIONS.includes(name) ? guard(fn) : fn,
      ]),
    )
  }, [seasonOpen, mutations])

  const value = useMemo(
    () => ({
      ...data,
      loading,
      error,
      refresh,
      selectSeason,
      editable,
      ...guardedMutations,
    }),
    [data, loading, error, refresh, selectSeason, editable, guardedMutations],
  )

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}

export function useData() {
  const context = useContext(DataContext)
  if (!context) throw new Error('useData tem de ser usado dentro de DataProvider')
  return context
}
