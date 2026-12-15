import { athleteDocumentName, downloadAthleteDoc } from '../lib/export'
import { photoToDataUrl } from '../lib/storage'

// Exportação Word e impressão/PDF da ficha individual.
export function useAthleteDocument({ athlete, profile, trDiv, dmtDiv, exportRowsRef }) {
  const onExportWord = async () => {
    let dataUrl = ''
    try {
      if (athlete.photo_path) dataUrl = await photoToDataUrl(athlete.photo_path)
    } catch {
      // A foto é opcional na exportação.
    }
    downloadAthleteDoc(athlete, profile, trDiv, dmtDiv, dataUrl, exportRowsRef.current || [])
  }

  const onPrint = () => {
    const previousTitle = document.title
    document.title = athleteDocumentName(athlete.name)
    let restored = false
    const restore = () => {
      if (restored) return
      restored = true
      document.title = previousTitle
      window.removeEventListener('afterprint', restore)
      clearTimeout(timer)
    }
    const timer = setTimeout(restore, 60_000)
    window.addEventListener('afterprint', restore)
    window.print()
  }

  return { onExportWord, onPrint }
}
