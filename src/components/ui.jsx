export function Spinner({ label = 'A carregar…' }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center gap-3 text-sm font-semibold text-[#50616c] dark:text-[#9cb0a4]">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#0b6b3a] border-t-transparent" />
      {label}
    </div>
  )
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="card mx-auto max-w-lg p-6 text-center">
      <div className="mb-2 text-2xl">⚠️</div>
      <p className="text-sm font-semibold text-red-700 dark:text-red-300">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-primary mt-4">
          Tentar novamente
        </button>
      )}
    </div>
  )
}

export function Badge({ children, tone = 'green', className = '' }) {
  const tones = {
    green: 'bg-[#e6f4ec] text-[#0b6b3a] dark:bg-[#193023] dark:text-[#4ade80]',
    dark: 'bg-[#263238] text-white',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    red: 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300',
    muted: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  }
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tones[tone]} ${className}`}>
      {children}
    </span>
  )
}

export function Field({ label, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-bold text-[#50616c] dark:text-[#9cb0a4]">{label}</span>
      {children}
    </label>
  )
}

export const inputClass =
  'w-full rounded-xl border border-[#dce5e0] bg-white px-3 py-2 text-sm outline-none transition focus:border-[#0b6b3a] focus:ring-2 focus:ring-[#0b6b3a]/15 dark:border-[#2f4037] dark:bg-[#101713] dark:text-white'
