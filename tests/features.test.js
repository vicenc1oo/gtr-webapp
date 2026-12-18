import { describe, expect, it } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  ALLOWED_PHOTO_TYPES,
  MAX_PHOTO_BYTES,
  photoStoragePath,
  validatePhotoFile,
} from '../src/lib/photos'
import { athleteDocumentName, buildAthleteDocHtml } from '../src/lib/export'
import AthleteAvatar from '../src/components/AthleteAvatar'
import JumpCatalogForm from '../src/components/catalog/JumpCatalogForm'
import { fieldValue } from '../src/components/catalog/fieldValue'
import { TrSeriesCard } from '../src/pages/AthletePage'
import {
  formatLastSignIn,
  homePathFor,
  isReauthenticationNeeded,
  normalizeRole,
  roleLabel,
  validatePasswordChange,
} from '../src/lib/account'

const athlete = {
  id: 'abc-123',
  name: 'Ana <Silva>',
  autoCategory: 'Infantis',
  tr_team_number: '1',
  dmt_team_number: '',
  photo_path: 'athletes/abc-123/profile.webp',
}
const profile = {
  trF1: {
    label: 'Série A',
    isCleared: false,
    dd: '9.4',
    execTarget: '8.0',
    elements: [{ name: 'Front <flip>', code: '1', dd: '2.0' }],
  },
  showTrSection: true,
  showDmtSection: true,
  dmtMeta: 'Nota Final Alvo 16.50',
  dmtF1: { label: 'F1', isCleared: false },
  dmtF2: { label: 'F2', isCleared: false },
  observations: 'Feito <b>teste</b>',
}
const trDiv = { label: 'Base' }
const dmtDiv = { label: '1.ª' }

describe('fotografias', () => {
  it('gera o caminho canónico por ginasta', () => {
    expect(photoStoragePath('abc-123')).toBe('athletes/abc-123/profile.webp')
    expect(photoStoragePath('')).toBe('')
  })

  it('valida tipo e tamanho do ficheiro', () => {
    expect(validatePhotoFile(null)).toContain('Seleciona')
    expect(validatePhotoFile({ type: 'application/pdf', size: 10 })).toContain('Formato')
    expect(validatePhotoFile({ type: ALLOWED_PHOTO_TYPES[0], size: MAX_PHOTO_BYTES + 1 })).toContain('5 MB')
    expect(validatePhotoFile({ type: 'image/webp', size: 1000 })).toBe('')
  })
})

describe('exportação Word', () => {
  it('inclui a foto quando existe', () => {
    const html = buildAthleteDocHtml(athlete, profile, trDiv, dmtDiv, 'data:image/webp;base64,AAA')
    expect(html).toContain('<img src="data:image/webp;base64,AAA"')
  })

  it('omite a foto quando não existe', () => {
    const html = buildAthleteDocHtml(athlete, profile, trDiv, dmtDiv)
    expect(html).not.toContain('<img')
  })

  it('faz escape de HTML nos dados do ginasta', () => {
    const html = buildAthleteDocHtml(athlete, profile, trDiv, dmtDiv)
    expect(html).not.toContain('Ana <Silva>')
    expect(html).toContain('Ana &lt;Silva&gt;')
    expect(html).toContain('Front &lt;flip&gt;')
    expect(html).toContain('&lt;b&gt;teste&lt;/b&gt;')
  })

  it('mantém a meta DMT visível', () => {
    const html = buildAthleteDocHtml(athlete, profile, trDiv, dmtDiv)
    expect(html).toContain('Nota Final Alvo 16.50')
  })

  it('exporta o HD e inclui o seu valor na nota final', () => {
    const scoreProfile = {
      ...profile,
      trF1: {
        ...profile.trF1,
        score: { tof: '18.4', hd: '8.7' },
      },
    }
    const html = buildAthleteDocHtml(athlete, scoreProfile, trDiv, dmtDiv)
    expect(html).toContain('HD: 8.7')
    expect(html).toContain('Nota final: 52.5')
  })

  it('exporta os saltos DMT com código, nome e DD e as séries extra', () => {
    const dmtProfile = {
      ...profile,
      dmtF1: {
        label: 'F1',
        isCleared: false,
        dd: '2.0',
        exec: '8.5',
        total: '15.5',
        elements: [
          { key: 'mount', code: '41o', name: 'Barani', dd: '0.7' },
          { key: 'spotter', code: '8--o', name: 'Duplo', dd: '2' },
          { key: 'dismount', code: '', name: '', dd: '' },
        ],
      },
      dmtExtraSeries: [
        {
          label: 'Série extra',
          dd: '1.3',
          exec: '8.5',
          total: '15.5',
          elements: [
            { key: 'mount', code: '', name: 'Vela', dd: '1.3' },
            { key: 'spotter', code: '', name: '', dd: '' },
            { key: 'dismount', code: '', name: '', dd: '' },
          ],
        },
      ],
    }
    const html = buildAthleteDocHtml(athlete, dmtProfile, trDiv, dmtDiv)
    expect(html).toContain('Barani')
    expect(html).toContain('8--o')
    expect(html).toContain('Série extra')
    expect(html).toContain('Séries extra')
    expect(html).toContain('1.3')
  })

  it('inclui a secção de saltos com todas as progressões e os seus estados', () => {
    const rows = [{
      group: 'Duplo Atrás & Companhia',
      notes: 'nota do grupo',
      skills: [
        { code: '12/', label: '<front>', to_train: true, performs: false, note: 'manter perna' },
        { code: '14/', label: '', to_train: false, performs: true, note: '' },
        { code: '16/', label: '', to_train: true, performs: true, note: '' },
        { code: '18/', label: '', to_train: false, performs: false, note: '' },
      ],
      toTrainCount: 2,
      performsCount: 2,
    }]
    const html = buildAthleteDocHtml(athlete, profile, trDiv, dmtDiv, '', rows)
    expect(html).toContain('Saltos</h2>')
    expect(html).toContain('Legenda: ● realiza · ○ a treinar · ● ○ ambos · — sem marca')
    expect(html).toContain('Duplo Atrás &amp; Companhia')
    expect(html).toContain('12/ (&lt;front&gt;) ○')
    expect(html).toContain('14/ ●')
    expect(html).toContain('16/ ● ○')
    expect(html).toContain('18/ —')
    expect(html).toContain('(manter perna)')
    expect(html).toContain('<th>Notas</th>')
    expect(html).toContain('nota do grupo')
  })

  it('omite a secção de saltos a treinar quando não há marcas', () => {
    const html = buildAthleteDocHtml(athlete, profile, trDiv, dmtDiv, '', [])
    expect(html).not.toContain('Saltos</h2>')
  })

  it('organiza a exportação por categoria, incluindo por classificar', () => {
    const rows = [
      {
        category: 'simples',
        group: '4- (back)',
        notes: '',
        skills: [{ code: '4-o', label: '', to_train: false, performs: true }],
        toTrainCount: 0,
        performsCount: 1,
      },
      {
        category: 'multiplo',
        group: 'Duplo Atrás',
        notes: '',
        skills: [{ code: '8--o', label: '', to_train: true, performs: false }],
        toTrainCount: 1,
        performsCount: 0,
      },
      {
        category: '',
        group: 'Triplo',
        notes: '',
        skills: [{ code: '12---o', label: '', to_train: true, performs: false }],
        toTrainCount: 1,
        performsCount: 0,
      },
    ]
    const html = buildAthleteDocHtml(athlete, profile, trDiv, dmtDiv, '', rows)
    expect(html.indexOf('<h3>Simples</h3>')).toBeLessThan(html.indexOf('<h3>Múltiplos</h3>'))
    expect(html.indexOf('<h3>Múltiplos</h3>')).toBeLessThan(html.indexOf('<h3>Por classificar</h3>'))
    expect(html).toContain('4-o ●')
    expect(html).toContain('8--o ○')
    expect(html).toContain('12---o ○')
    expect(html).toContain('Triplo</td>')
  })

  it('omite o TR na exportação quando o ginasta não compete', () => {
    const html = buildAthleteDocHtml(athlete, { ...profile, showTrSection: false }, trDiv, dmtDiv)
    expect(html).not.toContain('Trampolim Individual')
    expect(html).toContain('1. Duplo-Mini-Trampolim')
  })
})

describe('nome do ficheiro da ficha', () => {
  it('usa o padrão Ficha Individual - Nome - Data', () => {
    expect(athleteDocumentName('Ana Silva', new Date(2026, 10, 22))).toBe(
      'Ficha Individual - Ana Silva - 2026-11-22',
    )
    expect(athleteDocumentName('Ana Silva', new Date(2026, 10, 22), 'pdf')).toBe(
      'Ficha Individual - Ana Silva - 2026-11-22.pdf',
    )
  })

  it('remove caracteres inválidos em nomes de ficheiro', () => {
    expect(athleteDocumentName('Ana / Silva: 2', new Date(2026, 0, 5), '.doc')).toBe(
      'Ficha Individual - Ana Silva 2 - 2026-01-05.doc',
    )
  })
})

describe('avatar do ginasta', () => {
  it('mantém as iniciais como fallback quando não há foto', () => {
    const html = renderToStaticMarkup(
      React.createElement(AthleteAvatar, { athlete: { name: 'Ana Silva' }, fallback: 'AS', className: 'avatar' }),
    )
    expect(html).toContain('class="avatar"')
    expect(html).toContain('AS')
    expect(html).not.toContain('<img')
  })
})

describe('séries na ficha', () => {
  const filled = {
    label: 'TR Base Infantis',
    dd: '1.8',
    execTarget: '8.5',
    elements: [{ name: 'Ventral', code: '1-/', dd: '1.3' }],
  }
  const empty = { label: '', elements: [{ name: '', code: '', dd: '' }] }

  it('abre por omissão quando a série tem dados', () => {
    const html = renderToStaticMarkup(React.createElement(TrSeriesCard, { title: 'F1', series: filled }))
    expect(html).toContain('<details open')
    expect(html).toContain('>F1<')
    expect(html).toContain('DD (calculada)')
  })

  it('fica fechada quando a série está vazia', () => {
    const html = renderToStaticMarkup(React.createElement(TrSeriesCard, { title: 'F2', series: empty }))
    expect(html).toContain('<details')
    expect(html).not.toContain('<details open')
  })

  it('mostra os dados de voo e assinala a nota manual', () => {
    const series = {
      ...filled,
      score: { tof: '18.4', tofCrono: '19.1', hd: '8.7', finalScoreManual: '39.9' },
    }
    const html = renderToStaticMarkup(React.createElement(TrSeriesCard, { title: 'F1', series }))
    expect(html).toContain('TOF (crono)')
    expect(html).toContain('18.4')
    expect(html).toContain('19.1')
    expect(html).toContain('HD:')
    expect(html).toContain('8.7')
    expect(html).toContain('Nota final:')
    expect(html).toContain('39.9')
    expect(html).toContain('(manual)')
  })

  it('não mostra a etiqueta "Automática" numa série vazia', () => {
    const html = renderToStaticMarkup(React.createElement(TrSeriesCard, { title: 'F2', series: empty }))
    expect(html).not.toContain('Automática')
    expect(html).not.toContain('Personalizada')
    expect(html).not.toContain('Sem série')

    const filledHtml = renderToStaticMarkup(
      React.createElement(TrSeriesCard, { title: 'F1', series: filled }),
    )
    expect(filledHtml).toContain('Automática')
  })
})

describe('catálogo de saltos', () => {
  it('aceita o valor simples do TenthsInput e o evento dos inputs de texto', () => {
    expect(fieldValue('13')).toBe('13')
    expect(fieldValue({ target: { value: 'Straddle' } })).toBe('Straddle')
    expect(fieldValue(undefined)).toBeUndefined()
  })

  it('renderiza o formulário com a DD em décimos', () => {
    const html = renderToStaticMarkup(
      React.createElement(JumpCatalogForm, {
        editing: { id: null, code: '', name: '', ddTenths: '', notes: '' },
        setEditing: () => {},
        save: () => {},
        cancelEdit: () => {},
        busy: false,
      }),
    )
    expect(html).toContain('DD em décimos')
    expect(html).toContain('inputMode="numeric"')
  })
})

describe('conta', () => {
  it('rótulos de papel', () => {
    expect(roleLabel('admin')).toBe('Admin')
    expect(roleLabel('treinador')).toBe('Treinador')
    expect(roleLabel('ginasta')).toBe('Ginasta')
    expect(roleLabel('viewer')).toBe('Ginasta')
    expect(roleLabel(null)).toBe('Ginasta')
  })

  it('normaliza o papel antigo e calcula a página inicial', () => {
    expect(normalizeRole('viewer')).toBe('ginasta')
    expect(normalizeRole('ginasta')).toBe('ginasta')
    expect(normalizeRole(null)).toBe(null)
    expect(homePathFor({ role: 'ginasta', athleteId: 'a1' })).toBe('/ginasta/a1')
    expect(homePathFor({ role: 'ginasta' })).toBe('/')
    expect(homePathFor({ role: 'admin', athleteId: 'a1' })).toBe('/')
  })

  it('valida alteração de palavra-passe', () => {
    expect(validatePasswordChange({ currentPassword: '', newPassword: '1234567890', confirmPassword: '1234567890' })).toContain('atual')
    expect(validatePasswordChange({ currentPassword: 'antiga', newPassword: 'curta', confirmPassword: 'curta' })).toContain('8 caracteres')
    expect(validatePasswordChange({ currentPassword: 'antiga', newPassword: '12345678', confirmPassword: '12345678' })).toBe('')
    expect(validatePasswordChange({ currentPassword: 'antiga', newPassword: '1234567890', confirmPassword: 'outra' })).toContain('coincidem')
    expect(validatePasswordChange({ currentPassword: 'antiga', newPassword: '1234567890', confirmPassword: '1234567890' })).toBe('')
  })

  it('deteta necessidade de reautenticação', () => {
    expect(isReauthenticationNeeded({ code: 'reauthentication_required' })).toBe(true)
    expect(isReauthenticationNeeded({ message: 'nonce expired' })).toBe(true)
    expect(isReauthenticationNeeded({ code: 'invalid_credentials' })).toBe(false)
  })

  it('formata data e última sessão', () => {
    expect(formatLastSignIn(null)).toBe('Nunca')
    expect(formatLastSignIn('2026-11-21T10:00:00Z')).toMatch(/\d/)
    expect(formatLastSignIn('não-data')).toBe('—')
  })
})
