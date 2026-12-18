import { inputClass } from './inputStyles'

// Campo numérico para dificuldade introduzida em décimos (13 = 1,3 pontos).
// Aceita apenas dígitos; a conversão para pontos fica com quem guarda o valor.
export default function TenthsInput({ value, onChange, placeholder = 'ex.: 13', ...inputProps }) {
  const handleChange = (event) => {
    const next = event.target.value
    if (!/^\d*$/.test(next)) return
    onChange(next)
  }

  return (
    <input
      inputMode="numeric"
      value={value ?? ''}
      onChange={handleChange}
      placeholder={placeholder}
      className={inputClass}
      {...inputProps}
    />
  )
}
