// Os inputs de texto passam o evento; o TenthsInput passa directamente o valor
// (uma string de dígitos). Aceitar os dois evita o crash ao escrever a DD.
export function fieldValue(input) {
  return input && typeof input === 'object' && 'target' in input
    ? input.target.value
    : input
}
