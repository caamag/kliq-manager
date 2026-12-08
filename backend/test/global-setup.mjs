/**
 * Prepara um banco PostgreSQL limpo para os testes.
 * - No CI: usa DATABASE_URL_TEST (serviço postgres do GitHub Actions).
 * - Local: sobe um Postgres embutido temporário na porta 5434 (não mexe no banco do `npm run dev`).
 */
import { execSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export default async function globalSetup() {
  let url = process.env.DATABASE_URL_TEST

  if (!url) {
    const { default: EmbeddedPostgres } = await import('embedded-postgres')
    const pg = new EmbeddedPostgres({
      databaseDir: mkdtempSync(join(tmpdir(), 'kliq-test-pg-')),
      user: 'kliq',
      password: 'kliq',
      port: 5434,
      persistent: false,
      onLog: () => {},
    })
    await pg.initialise()
    await pg.start()
    await pg.createDatabase('kliq_test')
    globalThis.__KLIQ_PG__ = pg
    url = 'postgresql://kliq:kliq@localhost:5434/kliq_test?schema=public'
  }

  process.env.DATABASE_URL = url
  process.env.JWT_SECRET = 'test-secret'
  process.env.TZ_BUSINESS = 'America/Sao_Paulo'

  // Banco do zero a cada execução
  execSync('npx prisma migrate reset --force --skip-seed --skip-generate', {
    stdio: 'ignore',
    env: { ...process.env, DATABASE_URL: url },
  })
}
