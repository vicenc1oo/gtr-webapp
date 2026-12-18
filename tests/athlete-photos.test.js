import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveAthleteWithPhoto } from '../src/lib/athletePhotos'
import { ownsPhotoPath, photoStoragePath } from '../src/lib/photos'
import { deleteAthletePhoto, uploadAthletePhoto } from '../src/lib/storage'

vi.mock('../src/lib/storage', () => ({
  deleteAthletePhoto: vi.fn(),
  uploadAthletePhoto: vi.fn(),
}))

const savedWithPhoto = (photoPath) => vi.fn(async (_payload, id) => ({ id, photo_path: photoPath }))

describe('ownsPhotoPath', () => {
  it('reconhece só fotos dentro da pasta do próprio ginasta', () => {
    expect(ownsPhotoPath(photoStoragePath('abc'), 'abc')).toBe(true)
    expect(ownsPhotoPath('athletes/abc-antigo/profile.webp', 'abc-novo')).toBe(false)
    expect(ownsPhotoPath('athletes/abc10/profile.webp', 'abc1')).toBe(false)
    expect(ownsPhotoPath('', 'abc')).toBe(false)
    expect(ownsPhotoPath('athletes/abc/profile.webp', '')).toBe(false)
  })
})

describe('saveAthleteWithPhoto', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('apaga a foto do próprio ginasta ao remover', async () => {
    const saveBase = savedWithPhoto('athletes/a1/profile.webp')
    await saveAthleteWithPhoto(saveBase, { name: 'Ana' }, 'a1', { removePhoto: true })

    expect(deleteAthletePhoto).toHaveBeenCalledWith('athletes/a1/profile.webp')
    expect(saveBase).toHaveBeenLastCalledWith({ photo_path: null }, 'a1')
  })

  it('numa foto herdada da época anterior só limpa a referência', async () => {
    const saveBase = savedWithPhoto('athletes/a0-antigo/profile.webp')
    await saveAthleteWithPhoto(saveBase, { name: 'Ana' }, 'a1', { removePhoto: true })

    expect(deleteAthletePhoto).not.toHaveBeenCalled()
    expect(saveBase).toHaveBeenLastCalledWith({ photo_path: null }, 'a1')
  })

  it('uma foto nova é gravada na pasta do ginasta atual', async () => {
    uploadAthletePhoto.mockResolvedValue('athletes/a1/profile.webp')
    const saveBase = savedWithPhoto('athletes/a0-antigo/profile.webp')
    const photoFile = { size: 1024, type: 'image/webp' }
    await saveAthleteWithPhoto(saveBase, { name: 'Ana' }, 'a1', { photoFile })

    expect(uploadAthletePhoto).toHaveBeenCalledWith('a1', photoFile)
    expect(saveBase).toHaveBeenLastCalledWith({ photo_path: 'athletes/a1/profile.webp' }, 'a1')
    expect(deleteAthletePhoto).not.toHaveBeenCalled()
  })
})
