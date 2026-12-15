import { Component } from 'react'

// Rede de segurança para erros de render. Sem isto, um erro num componente
// dava ecrã branco sem forma de recuperar. Mostra mensagem amigável e deixa
// recarregar a app; os dados na base não são afetados por erros de interface.
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Erro não tratado na interface:', error, info?.componentStack)
  }

  handleReload = () => window.location.reload()

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="card max-w-md p-6 text-center">
          <div className="mb-2 text-2xl">⚠️</div>
          <h1 className="mb-2 text-lg font-extrabold text-[#0b6b3a] dark:text-[#4ade80]">
            Algo correu mal
          </h1>
          <p className="text-sm text-[#50616c] dark:text-[#9cb0a4]">
            Ocorreu um erro inesperado ao mostrar esta página. Os dados guardados não
            foram afetados — recarrega para continuar.
          </p>
          <button type="button" onClick={this.handleReload} className="btn-primary mt-5 w-full">
            Recarregar
          </button>
        </div>
      </div>
    )
  }
}
