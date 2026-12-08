/**
 * Ambiente de desenvolvimento SEM Docker.
 *
 * 1. Sobe um PostgreSQL 16 embutido (pacote embedded-postgres) com os dados em backend/.pgdata
 * 2. Cria o banco e aplica as migrations do Prisma
 * 3. Na primeira vez, roda o seed (conta SEED_EMAIL / SEED_PASSWORD do .env)
 * 4. Inicia a API NestJS com hot reload
 *
 * Ctrl+C desliga a API e o banco juntos.
 */
import EmbeddedPostgres from 'embedded-postgres'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = join(root, '.pgdata')

// Lê o backend/.env
for (const line of readFileSync(join(root, '.env'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2]
}

const url = new URL(process.env.DATABASE_URL)
const dbName = url.pathname.replace(/^\//, '')
const log = (msg) => console.log(`\x1b[32m[kliq-db]\x1b[0m ${msg}`)

const firstRun = !existsSync(join(dataDir, 'PG_VERSION'))
// Se o PC desligou com o banco aberto, sobra um arquivo de trava que impede o próximo start
if (!firstRun) rmSync(join(dataDir, 'postmaster.pid'), { force: true })

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  port: Number(url.port || 5432),
  persistent: true,
  onLog: () => {},
})

const run = (cmd) => {
  const r = spawnSync(cmd, { cwd: root, stdio: 'inherit', shell: true, env: process.env })
  if (r.status !== 0) throw new Error(`Falhou: ${cmd}`)
}

let api
let stopping = false
async function shutdown(code = 0) {
  if (stopping) return
  stopping = true
  api?.kill()
  log('desligando o banco…')
  await pg.stop().catch(() => {})
  process.exit(code)
}
process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

try {
  if (firstRun) {
    log('primeira execução: criando o banco local em backend/.pgdata (leva alguns segundos)…')
    await pg.initialise()
  }
  await pg.start()
  log(`PostgreSQL rodando na porta ${url.port}`)

  if (firstRun) await pg.createDatabase(dbName).catch(() => {})

  log('aplicando migrations…')
  run('npx prisma migrate deploy')

  if (firstRun) {
    log('criando dados de exemplo…')
    run('npx ts-node prisma/seed.ts')
  }

  log('iniciando a API…')
  api = spawn('npx nest start --watch', { cwd: root, stdio: 'inherit', shell: true, env: process.env })
  api.on('exit', (code) => shutdown(code ?? 0))
} catch (err) {
  console.error(err)
  await shutdown(1)
}
