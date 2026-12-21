/**
 * Build da API na Vercel (`npm run vercel-build`).
 *
 * - Produção: aplica as migrações pendentes no banco ANTES do código novo entrar no ar.
 *   Sem DATABASE_URL, falha de propósito (melhor não publicar do que subir sem o banco migrado).
 * - Preview (branches e PRs) e desenvolvimento: só compila. Uma branch ainda não aprovada nunca
 *   mexe no banco, e o build não quebra quando o preview não tem DATABASE_URL.
 */
import { execSync } from 'node:child_process'

const run = (cmd) => execSync(cmd, { stdio: 'inherit' })
const env = process.env.VERCEL_ENV ?? 'development'

if (env === 'production') {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL não está disponível no build de produção. Confira as variáveis do projeto na Vercel (ambiente Production).')
    process.exit(1)
  }
  run('npx prisma migrate deploy')
} else {
  console.log(`Build de ${env}: migrações puladas (só rodam no deploy de produção).`)
}

run('npx nest build')
