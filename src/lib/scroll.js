// Scroll suave até a um elemento por id, depois de abrir um editor.
// O duplo rAF garante que o React já submeteu o render do editor e o layout
// está assentado antes de o scroll acontecer.
export function scrollToId(id) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  })
}
