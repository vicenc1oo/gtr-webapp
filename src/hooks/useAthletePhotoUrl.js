import { useEffect, useState } from 'react'
import { getAthletePhotoUrl } from '../lib/storage'

// URL assinado da foto do ginasta. Limpa o valor quando o caminho muda e
// ignora respostas tardias para não pintar a foto de um atleta anterior.
export function useAthletePhotoUrl(path) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    let active = true
    setUrl('')
    if (path) {
      getAthletePhotoUrl(path)
        .then((next) => active && setUrl(next))
        .catch(() => {})
    }
    return () => {
      active = false
    }
  }, [path])

  return url
}
