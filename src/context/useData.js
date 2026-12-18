import { useContext } from 'react'
import { DataContext } from './dataContext'

export function useData() {
  const context = useContext(DataContext)
  if (!context) throw new Error('useData tem de ser usado dentro de DataProvider')
  return context
}
