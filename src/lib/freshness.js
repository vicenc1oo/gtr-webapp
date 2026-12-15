// Estratégia de frescura de dados e de versão.
//
// Os browsers móveis mantêm a tab viva durante dias: ao voltar à app, o
// estado em memória pode ter dias. Duas proteções complementares:
//   1. Recarregar os dados (bootstrap) em silêncio quando a app volta a
//      primeiro plano depois de inatividade.
//   2. Comparar o bundle JS em execução com o servido pelo site, para avisar
//      quando há um deploy novo numa tab esquecida.

export const REFRESH_AFTER_MS = 5 * 60 * 1000
export const BUNDLE_CHECK_INTERVAL_MS = 15 * 60 * 1000
export const BUNDLE_RECHECK_MS = 5 * 60 * 1000

export function isStale(lastAt, now = Date.now(), afterMs = REFRESH_AFTER_MS) {
  if (!lastAt) return true
  return now - lastAt >= afterMs
}

export const BUNDLE_PATTERN = /assets\/index-[\w.-]+\.js/

// Nome do bundle principal dentro do HTML servido pelo site.
export function bundleNameFromHtml(html) {
  return String(html ?? '').match(BUNDLE_PATTERN)?.[0] || ''
}

// Nome do bundle principal entre os scripts da página em execução.
export function runningBundleName(scriptSources = []) {
  for (const src of scriptSources) {
    const match = String(src ?? '').match(BUNDLE_PATTERN)
    if (match) return match[0]
  }
  return ''
}
