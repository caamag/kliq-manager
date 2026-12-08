import { Link } from 'react-router-dom'

export default function NotFound({ message = 'Esta página não existe.' }: { message?: string }) {
  return (
    <main className="bg-kliq flex min-h-svh flex-col items-center justify-center gap-6 px-4 text-center">
      <img src="/logos/kliq-simbolo-sem-fundo.svg" alt="" className="h-16 w-16" />
      <h1 className="text-3xl font-bold">Peça fora do lugar</h1>
      <p className="max-w-md text-ardosia">{message}</p>
      <Link to="/admin" className="btn-secondary">Ir para o kliq manager</Link>
    </main>
  )
}
