// Posição das séries no catálogo TR/DMT: a ordem deixa de se escrever à mão.
// Uma série nova fica na última posição do seu grupo; a ordem muda com setas
// na lista, que reatribuem posições 1..N ao grupo inteiro. Grupos: Divisão +
// Escalão (TR) e Divisão + Escalão + Passagem (DMT).

// Próxima posição livre dentro de um grupo de séries.
export function nextSortOrder(groupPresets) {
  const max = (Array.isArray(groupPresets) ? groupPresets : []).reduce(
    (max, preset) => Math.max(max, Number(preset?.sort_order) || 0),
    0,
  )
  return max + 1
}

// Reordena o grupo movendo o preset `delta` posições (−1 sobe, +1 desce) e
// devolve as atualizações a persistir: [{ id, sortOrder }] com posições
// 1..N. null quando o preset não existe ou já está na extremidade.
export function reorderGroup(presets, id, delta, groupKeys) {
  const list = Array.isArray(presets) ? presets : []
  const index = list.findIndex((preset) => preset?.id === id)
  if (index === -1) return null

  const groupOf = (preset) => groupKeys.map((key) => preset?.[key] ?? '').join('|')
  const group = groupOf(list[index])
  const members = list.filter((preset) => groupOf(preset) === group)
  const from = members.findIndex((preset) => preset?.id === id)
  const to = from + delta
  if (to < 0 || to >= members.length) return null

  const reordered = [...members]
  const [moved] = reordered.splice(from, 1)
  reordered.splice(to, 0, moved)
  return reordered.map((preset, position) => ({
    id: preset.id,
    sortOrder: position + 1,
  }))
}
