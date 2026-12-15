// Formatação de strings: slugs, nomes, iniciais e datas.

export function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'ginasta'
}

export function cleanName(name) {
  return String(name || '').replace(/[*-]+$/g, '').trim()
}

export function initials(name) {
  return cleanName(name)
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0] || '')
    .join('')
    .toUpperCase()
}

export function formatDate(dateString) {
  if (!dateString) return '—'
  const [day, month, year] = String(dateString).split('/')
  if (day && month && year) return `${day}/${month}/${year}`
  return dateString
}
