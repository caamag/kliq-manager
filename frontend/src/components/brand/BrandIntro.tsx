import { useEffect, useState } from 'react'
import { useI18n } from '../../lib/i18n'
import './brand-intro.css'

/**
 * Abertura padrão da marca Kliq — use em qualquer produto da família.
 *
 * Coreografia (≈3,4 s):
 *  1. As quatro peças do símbolo se encaixam em volta do centro.
 *  2. O lettering "kli" é desenhado; o "q" aparece flutuando FORA da palavra, à direita.
 *  3. O "q" se aproxima, recua (antecipação) e dispara até se encaixar.
 *  4. No encontro: brilho verde, anel, faíscas e o "clique!" em cima do "q".
 *  5. O nome do produto (ex.: "manager") sobe embaixo do logotipo, seguido da assinatura.
 *  6. Cortina noite + lima sobe e revela a página.
 *
 * <BrandIntro product="manager" onReveal={…} onDone={…} />
 */

const PIECES = [
  { c: '#B2E32A', a: [18, 18], b: [50, 18], cls: 'bi-p1' },
  { c: '#87C53A', a: [82, 18], b: [82, 50], cls: 'bi-p2' },
  { c: '#4E9A3A', a: [82, 82], b: [50, 82], cls: 'bi-p3' },
  { c: '#8FA5A5', a: [18, 82], b: [18, 50], cls: 'bi-p4' },
]

/** Tempo (ms) até a cortina começar a subir */
export const BRAND_INTRO_HOLD = 3400
const CURTAIN_MS = 1100

type Props = {
  /** Sufixo do produto exibido embaixo do logotipo (ex.: "manager"). Omitir = só "kliq". */
  product?: string
  tagline?: string
  /** Chamado quando a cortina começa a subir (bom momento para animar a página) */
  onReveal?: () => void
  /** Chamado quando a abertura terminou e pode ser desmontada */
  onDone: () => void
}

/** Teclas que rolam a página */
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '])

/**
 * Trava a rolagem durante a abertura: leva ao topo, desliga a restauração de rolagem do navegador
 * e bloqueia roda do mouse, toque e teclado (o overflow sozinho não segura o toque no iOS).
 * Devolve a função que destrava; pode ser chamada mais de uma vez.
 */
function lockScroll() {
  const html = document.documentElement
  const history = window.history
  const restoration = history.scrollRestoration
  if (restoration) history.scrollRestoration = 'manual'
  window.scrollTo(0, 0)
  html.classList.add('intro-lock')
  document.body.classList.add('intro-lock')
  const block = (e: Event) => e.preventDefault()
  const blockKeys = (e: KeyboardEvent) => { if (SCROLL_KEYS.has(e.key)) e.preventDefault() }
  window.addEventListener('wheel', block, { passive: false })
  window.addEventListener('touchmove', block, { passive: false })
  window.addEventListener('keydown', blockKeys)
  let locked = true
  return () => {
    if (!locked) return
    locked = false
    html.classList.remove('intro-lock')
    document.body.classList.remove('intro-lock')
    window.removeEventListener('wheel', block)
    window.removeEventListener('touchmove', block)
    window.removeEventListener('keydown', blockKeys)
    if (restoration) history.scrollRestoration = restoration
  }
}

export default function BrandIntro({ product, tagline: taglineProp, onReveal, onDone }: Props) {
  const { t } = useI18n()
  const tagline = taglineProp ?? t('Aqui, todas as suas peças se encaixam.')
  const [out, setOut] = useState(false)

  useEffect(() => {
    const unlock = lockScroll()
    const t1 = setTimeout(() => {
      // A página aparece sempre do topo, mesmo que o navegador tenha guardado a rolagem anterior
      window.scrollTo(0, 0)
      setOut(true)
      onReveal?.()
    }, BRAND_INTRO_HOLD)
    const t2 = setTimeout(() => {
      unlock()
      onDone()
    }, BRAND_INTRO_HOLD + CURTAIN_MS)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      unlock()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`bi ${out ? 'bi-out' : ''}`} role="status" aria-label={t('Carregando {name}', { name: `kliq${product ? ` ${product}` : ''}` })}>
      <div className="bi-layer bi-lima" />
      <div className="bi-layer bi-dark">
        <div className="bi-grid" />
        <div className="bi-glow" />
      </div>

      <div className="bi-stage">
        <div className="bi-lockup">
          <div className="bi-flash" />
          <svg className="bi-logo" viewBox="-10 -30 344 188" overflow="visible" aria-hidden="true">
            <g className="bi-bump">
              <svg x="0" y="5" width="92" height="92" viewBox="0 0 100 100" overflow="visible">
                {PIECES.map((p) => (
                  <g key={p.cls} className={`bi-piece ${p.cls}`}>
                    <line x1={p.a[0]} y1={p.a[1]} x2={p.b[0]} y2={p.b[1]} stroke={p.c} strokeWidth={15} strokeLinecap="round" />
                    <circle cx={p.a[0]} cy={p.a[1]} r={12} fill={p.c} />
                    <circle cx={p.b[0]} cy={p.b[1]} r={12} fill={p.c} />
                  </g>
                ))}
                <circle className="bi-core" cx={50} cy={50} r={12} fill="#fff" />
              </svg>
              <svg x="120" y="0" width="194" height="128" viewBox="0 0 194 128" overflow="visible">
                <g fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round" strokeLinejoin="round">
                  <path className="bi-stroke bi-s1" d="M12 12V90" />
                  <path className="bi-stroke bi-s2" d="M14 68C26 62 36 52 44 40" />
                  <path className="bi-stroke bi-s2" d="M27 57C34 68 40 79 45 90" />
                  <path className="bi-stroke bi-s3" d="M68 12V74C68 85 73 90 82 90" />
                  <path className="bi-stroke bi-s4" d="M106 52V90" />
                  <g className="bi-q">
                    <circle cx="150" cy="67" r="22" />
                    <path d="M172 46V110C172 117 176 120 182 120" />
                  </g>
                </g>
                <circle className="bi-ring" cx="128" cy="67" r="16" fill="none" stroke="#B2E32A" />
                {Array.from({ length: 8 }, (_, i) => (
                  <line
                    key={i}
                    className="bi-spark"
                    x1="128" y1="40" x2="128" y2="30"
                    stroke="#B2E32A" strokeWidth={4} strokeLinecap="round"
                    style={{ ['--a' as string]: `${i * 45}deg`, transformOrigin: '128px 67px', transformBox: 'view-box' }}
                  />
                ))}
                <circle className="bi-dot" cx="106" cy="24" r="9" fill="#B2E32A" />
              </svg>
            </g>
          </svg>
          <span className="bi-click">{t('clique!')}</span>
          {product && <span className="bi-product">{product}</span>}
        </div>
        {tagline && <p className="bi-tag">{tagline}</p>}
      </div>
    </div>
  )
}
