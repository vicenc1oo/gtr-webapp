// Deteção de saltos repetidos numa série.
//
// Regra (TR e DMT): a 2.ª ocorrência (e seguintes) do mesmo salto vale DD 0.
// A igualdade é definida por aparelho através de `identityFn` — no TR o
// código e a direção contam (4-o atrás ≠ 4-o frente); no DMT só o código.
// O treinador pode confirmar num elemento que não é repetição
// (`repeatConfirmed`), e nesse caso a DD conta normalmente.

export function repeatedJumpIndexes(elements, identityFn) {
  const repeated = new Set()
  if (!Array.isArray(elements)) return repeated
  const seen = new Set()
  elements.forEach((element, index) => {
    const identity = identityFn(element)
    if (!identity) return
    if (seen.has(identity)) {
      repeated.add(index)
      return
    }
    seen.add(identity)
  })
  return repeated
}
