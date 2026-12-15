import { useAthletePhotoUrl } from '../hooks/useAthletePhotoUrl'
import { initials } from '../lib/rules'

// Foto do ginasta com iniciais como fallback quando não existe fotografia.
export default function AthleteAvatar({ athlete, fallback, className = '', imgClassName = 'h-full w-full object-cover' }) {
  const url = useAthletePhotoUrl(athlete?.photo_path || '')

  return (
    <div className={className}>
      {url ? (
        <img src={url} alt={`Fotografia de ${athlete?.name || 'ginasta'}`} className={imgClassName} />
      ) : (
        fallback ?? initials(athlete?.name || '')
      )}
    </div>
  )
}
