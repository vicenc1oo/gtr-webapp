import { formatLastSignIn, roleLabel } from '../lib/account'

export default function AuditList({ entries }) {
  if (!entries.length) {
    return <p className="text-xs text-[#667085] dark:text-[#9cb0a4]">Sem alterações de papel registadas.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="bg-[#f4f7f5] text-[#50616c] dark:bg-[#101713] dark:text-[#9cb0a4]">
          <tr>
            {['Utilizador', 'De', 'Para', 'Alterado por', 'Quando'].map((heading) => (
              <th key={heading} className="whitespace-nowrap px-2.5 py-2 font-extrabold">{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef2ef] dark:divide-[#26352d]">
          {entries.map((entry) => (
            <tr key={entry.id}>
              <td className="px-2.5 py-2 font-semibold">{entry.target_email}</td>
              <td className="px-2.5 py-2">{roleLabel(entry.old_role)}</td>
              <td className="px-2.5 py-2 font-bold text-[#0b6b3a] dark:text-[#4ade80]">{roleLabel(entry.new_role)}</td>
              <td className="px-2.5 py-2">{entry.changed_by_email}</td>
              <td className="whitespace-nowrap px-2.5 py-2 text-[#667085]">{formatLastSignIn(entry.changed_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
