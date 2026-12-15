import { photoStoragePath } from './photos'
import { deleteAthletePhoto, uploadAthletePhoto } from './storage'

// Guarda os dados base e, a seguir, aplica a foto escolhida.
// O upload usa o id real do ginasta (já existente ou recém-criado).
export async function saveAthleteWithPhoto(saveBase, payload, id, photo = {}) {
  const saved = await saveBase(payload, id)
  const athleteId = saved?.id || id
  const { photoFile, removePhoto } = photo

  if (photoFile && athleteId) {
    const path = await uploadAthletePhoto(athleteId, photoFile)
    await saveBase({ photo_path: path }, athleteId)
  } else if (removePhoto && athleteId) {
    await deleteAthletePhoto(saved?.photo_path || photoStoragePath(athleteId))
    await saveBase({ photo_path: null }, athleteId)
  }
  return saved
}
