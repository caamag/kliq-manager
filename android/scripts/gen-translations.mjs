#!/usr/bin/env node
/**
 * Gera android/app/src/main/java/com/kliq/manager/i18n/Translations.kt a partir de
 * frontend/src/lib/translations.ts, para o app e o site usarem exatamente os mesmos textos.
 *
 * Uso (na raiz do repo):  node android/scripts/gen-translations.mjs
 * Com --check, só confere se o arquivo gerado está em dia (usado no CI).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const src = resolve(root, 'frontend/src/lib/translations.ts')
const out = resolve(root, 'android/app/src/main/java/com/kliq/manager/i18n/Translations.kt')

const ts = readFileSync(src, 'utf8')
const start = ts.indexOf('{', ts.indexOf('export const TRANSLATIONS'))
const end = ts.lastIndexOf('}')
// O objeto é um literal JS puro (só strings e arrays): dá para avaliar direto
const table = new Function(`return (${ts.slice(start, end + 1)})`)()

const kt = (s) => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/\n/g, '\\n') + '"'

const entries = Object.entries(table)
const CHUNK = 250
const parts = []
for (let i = 0; i < entries.length; i += CHUNK) {
  const body = entries
    .slice(i, i + CHUNK)
    .map(([pt, [en, es]]) => `        m[${kt(pt)}] = arrayOf(${kt(en)}, ${kt(es)})`)
    .join('\n')
  parts.push(`    private fun part${parts.length}(m: HashMap<String, Array<String>>) {\n${body}\n    }`)
}

const code = `// GERADO por android/scripts/gen-translations.mjs a partir de frontend/src/lib/translations.ts.
// Não edite à mão: rode \`node android/scripts/gen-translations.mjs\` na raiz do repo.
package com.kliq.manager.i18n

/** Texto em português (a chave) -> [inglês, espanhol] */
internal object Translations {
    val table: Map<String, Array<String>> by lazy {
        val m = HashMap<String, Array<String>>(${entries.length * 2})
${parts.map((_, i) => `        part${i}(m)`).join('\n')}
        m
    }

${parts.join('\n\n')}
}
`

if (process.argv.includes('--check')) {
  let current = ''
  try { current = readFileSync(out, 'utf8') } catch { /* não existe */ }
  if (current !== code) {
    console.error('Translations.kt está desatualizado. Rode: node android/scripts/gen-translations.mjs')
    process.exit(1)
  }
  console.log(`Translations.kt em dia (${entries.length} textos).`)
} else {
  writeFileSync(out, code)
  console.log(`Translations.kt gerado com ${entries.length} textos.`)
}
