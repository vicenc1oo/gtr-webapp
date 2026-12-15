const TONES = {
  error: 'rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300',
  success: 'rounded-xl bg-[#e6f4ec] px-3 py-2 text-xs font-semibold text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]',
  warning: 'rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
}

export default function CatalogNotice({ tone = 'error', className = '', children }) {
  return <p className={`${TONES[tone]} ${className}`.trim()}>{children}</p>
}
