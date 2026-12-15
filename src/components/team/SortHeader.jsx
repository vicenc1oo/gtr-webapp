import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'

export default function SortHeader({ column, sort, onSort, className = 'px-3' }) {
  const active = sort.key === column.key
  const Icon = !active ? ArrowUpDown : sort.direction === 'asc' ? ArrowUp : ArrowDown
  return (
    <th
      className={`whitespace-nowrap py-2.5 font-extrabold ${className}`}
      aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        onClick={() => onSort(column.key)}
        className={`inline-flex items-center gap-1 rounded px-1 py-0.5 transition hover:bg-white/10 ${active ? 'text-[#4ade80]' : ''}`}
        title={`Ordenar por ${column.label}`}
      >
        {column.label}
        <Icon size={12} className={active ? '' : 'opacity-50'} />
      </button>
    </th>
  )
}
