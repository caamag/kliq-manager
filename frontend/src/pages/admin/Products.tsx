import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertTriangle, Boxes, Check, Loader2, Minus, Package, PackagePlus, Pencil, Plus, Search, ShoppingBag, Trash2, Undo2, Wallet } from 'lucide-react'
import { api } from '../../lib/api'
import type { Product, ProductSale } from '../../lib/types'
import { addDays, brl, dayParts, todayLocal } from '../../lib/format'
import { useI18n } from '../../lib/i18n'
import { Alert, Modal, PageHeader, Spinner, useConfirm } from '../../components/ui'

const LOW_STOCK = 3

type Editing =
  | { kind: 'product'; item: Product | null }
  | { kind: 'sell'; item: Product }
  | { kind: 'restock'; item: Product }
  | null

export default function Products() {
  const [products, setProducts] = useState<Product[] | null>(null)
  const [sales, setSales] = useState<ProductSale[]>([])
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Editing>(null)
  const [error, setError] = useState('')
  const [confirmDialog, ask] = useConfirm()
  const { t, tr } = useI18n()

  const today = todayLocal()
  const monthStart = `${today.slice(0, 7)}-01`

  const load = () =>
    Promise.all([api<Product[]>('/products'), api<ProductSale[]>(`/products/sales?from=${addDays(today, -60)}&to=${today}`)])
      .then(([p, s]) => {
        setProducts(p)
        setSales(s)
      })
      .catch((e) => setError(e.message))

  useEffect(() => {
    load()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (products ?? []).filter((p) => !q || p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q))
  }, [products, query])

  const units = (products ?? []).reduce((s, p) => s + p.stock, 0)
  const stockValue = (products ?? []).reduce((s, p) => s + p.stock * p.priceCents, 0)
  const monthSales = sales.filter((s) => s.date >= monthStart)
  const monthUnits = monthSales.reduce((s, x) => s + x.quantity, 0)
  const monthRevenue = monthSales.reduce((s, x) => s + x.totalCents, 0)
  const alerts = (products ?? []).filter((p) => p.stock <= LOW_STOCK)

  async function remove(p: Product) {
    const ok = await ask({
      title: t('Remover produto?'),
      message: tr('{name} sai do catálogo e o histórico de vendas dele também é apagado.', { name: <strong className="text-noite">{p.name}</strong> }),
      confirmLabel: t('Remover produto'),
    })
    if (!ok) return
    await api(`/products/${p.id}`, { method: 'DELETE' })
    load()
  }

  async function undo(s: ProductSale) {
    const ok = await ask({
      title: t('Desfazer venda?'),
      message: tr('A venda de {item} ({total}) será apagada e as unidades voltam para o estoque.', {
        item: <strong className="text-noite">{s.quantity}× {s.productName}</strong>,
        total: brl(s.totalCents),
      }),
      confirmLabel: t('Desfazer venda'),
    })
    if (!ok) return
    await api(`/products/sales/${s.id}`, { method: 'DELETE' })
    load()
  }

  const done = () => {
    setEditing(null)
    load()
  }

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        eyebrow={t('Produtos')}
        title={t('Estoque e vendas')}
        description={t('Cadastre o que você vende no balcão, registre cada venda e o estoque baixa sozinho.')}
        actions={
          <button type="button" className="btn-primary" onClick={() => setEditing({ kind: 'product', item: null })}>
            {t('Novo produto')} <span className="btn-dot"><Plus size={16} /></span>
          </button>
        }
      />
      {error && <Alert>{error}</Alert>}

      {!products ? (
        <Spinner />
      ) : (
        <>
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <div className="tile bg-[#E6F2D3]">
              <span className="tile-icon bg-floresta text-lima"><Boxes size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Unidades em estoque')}</span>
              <span className="tile-value">{units}</span>
              <span className="text-xs text-ardosia">{t('{n} produto(s)', { n: products.length })}</span>
            </div>
            <div className="tile bg-[#E4EBEA]">
              <span className="tile-icon bg-ardosia text-white"><Package size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Valor em estoque')}</span>
              <span className="tile-value">{brl(stockValue)}</span>
              <span className="text-xs text-ardosia">{t('a preço de venda')}</span>
            </div>
            <div className="tile bg-[#F3F9DC]">
              <span className="tile-icon bg-lima text-noite"><ShoppingBag size={18} /></span>
              <span className="text-sm font-medium text-ardosia">{t('Vendidos no mês')}</span>
              <span className="tile-value">{monthUnits}</span>
              <span className="text-xs text-ardosia">{t('{n} venda(s)', { n: monthSales.length })}</span>
            </div>
            <div className="tile bg-noite text-white">
              <span className="tile-icon bg-musgo text-lima"><Wallet size={18} /></span>
              <span className="text-sm font-medium text-salvia-clara">{t('Faturamento no mês')}</span>
              <span className="tile-value text-lima">{brl(monthRevenue)}</span>
              <span className="text-xs text-salvia-clara">{t('só produtos')}</span>
            </div>
          </div>

          {alerts.length > 0 && (
            <p role="status" className="flex flex-wrap items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <AlertTriangle size={16} className="shrink-0" />
              <strong>{t('Atenção ao estoque:')}</strong>
              {alerts.map((p) => `${p.name} (${p.stock === 0 ? t('esgotado') : t('{n} un.', { n: p.stock })})`).join(' · ')}
            </p>
          )}

          <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
            {/* Catálogo e estoque */}
            <section className="card flex min-w-0 flex-col p-5 sm:p-6">
              <header className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><Boxes size={18} className="text-floresta" /> {t('Estoque')}</h2>
                <label className="relative w-full sm:w-64">
                  <span className="sr-only">{t('Buscar produto')}</span>
                  <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-salvia" />
                  <input className="field min-h-[42px] rounded-full pl-10 text-sm" placeholder={t('Buscar produto')} value={query} onChange={(e) => setQuery(e.target.value)} />
                </label>
              </header>

              {products.length === 0 ? (
                <p className="py-10 text-center text-sm text-ardosia">{t('Nenhum produto ainda. Cadastre o primeiro para controlar o estoque.')}</p>
              ) : list.length === 0 ? (
                <p className="py-10 text-center text-sm text-ardosia">{t('Nenhum produto encontrado para “{query}”.', { query })}</p>
              ) : (
                <ul className="stagger flex flex-col divide-y divide-borda">
                  {list.map((p) => {
                    const out = p.stock === 0
                    const low = !out && p.stock <= LOW_STOCK
                    return (
                      <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-3 py-4 md:flex-nowrap">
                        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-broto text-floresta">
                          <Package size={18} />
                        </span>
                        <div className="flex min-w-0 flex-[1_1_130px] flex-col">
                          <span className="font-semibold">{p.name}</span>
                          <span className="truncate text-sm text-ardosia">{p.description || t('Sem descrição')}</span>
                        </div>
                        <span className="min-w-[68px] shrink-0 whitespace-nowrap font-display font-bold text-floresta">{brl(p.priceCents)}</span>
                        <span
                          className={`inline-flex min-w-[104px] shrink-0 items-center justify-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                            out ? 'bg-red-50 text-red-800' : low ? 'bg-amber-50 text-amber-900' : 'bg-broto text-floresta'
                          }`}
                        >
                          {(out || low) && <AlertTriangle size={13} />}
                          {out ? t('Esgotado') : t('{n} em estoque', { n: p.stock })}
                        </span>
                        <div className="ml-auto flex shrink-0 gap-1.5">
                          <button type="button" disabled={out} onClick={() => setEditing({ kind: 'sell', item: p })} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-floresta px-3.5 text-xs font-semibold text-white transition hover:bg-noite disabled:cursor-not-allowed disabled:opacity-40">
                            <ShoppingBag size={14} /> {t('Vender')}
                          </button>
                          <button type="button" className="btn-icon h-9 w-9" aria-label={t('Repor estoque de {name}', { name: p.name })} title={t('Repor estoque')} onClick={() => setEditing({ kind: 'restock', item: p })}><PackagePlus size={15} /></button>
                          <button type="button" className="btn-icon h-9 w-9" aria-label={t('Editar {name}', { name: p.name })} onClick={() => setEditing({ kind: 'product', item: p })}><Pencil size={15} /></button>
                          <button type="button" className="btn-icon h-9 w-9 hover:border-red-300 hover:text-red-700" aria-label={t('Remover {name}', { name: p.name })} onClick={() => remove(p)}><Trash2 size={15} /></button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            {/* Vendas recentes */}
            <section className="card flex min-w-0 flex-col p-5 sm:p-6">
              <header className="mb-3 flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-lg font-semibold"><ShoppingBag size={18} className="text-floresta" /> {t('Vendas recentes')}</h2>
                <span className="text-xs text-ardosia">{t('últimos 60 dias')}</span>
              </header>
              {sales.length === 0 ? (
                <p className="py-10 text-center text-sm text-ardosia">{t('Nenhuma venda registrada ainda.')}</p>
              ) : (
                <ul className="flex max-h-[560px] flex-col divide-y divide-borda overflow-y-auto pr-1">
                  {sales.slice(0, 40).map((s) => {
                    const d = dayParts(s.date)
                    return (
                      <li key={s.id} className="flex items-center gap-3 py-3">
                        <span className="flex w-11 shrink-0 flex-col items-center rounded-xl bg-nevoa py-1.5 leading-tight">
                          <span className="text-[10px] font-semibold uppercase text-ardosia">{d.month}</span>
                          <span className="font-display text-base font-bold">{d.num}</span>
                        </span>
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-semibold">{s.productName}</span>
                          <span className="text-xs text-ardosia">{s.quantity} × {brl(s.unitPriceCents)}</span>
                        </div>
                        <span className="shrink-0 whitespace-nowrap font-display text-sm font-bold text-floresta">{brl(s.totalCents)}</span>
                        <button type="button" onClick={() => undo(s)} aria-label={t('Desfazer venda de {name}', { name: s.productName })} title={t('Desfazer venda')} className="btn-icon h-8 w-8">
                          <Undo2 size={14} />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      {confirmDialog}
      <Modal
        open={editing !== null}
        title={
          editing?.kind === 'sell' ? t('Vender {name}', { name: editing.item.name }) : editing?.kind === 'restock' ? t('Repor {name}', { name: editing.item.name }) : editing?.item ? t('Editar produto') : t('Novo produto')
        }
        onClose={() => setEditing(null)}
      >
        {editing?.kind === 'product' && <ProductForm product={editing.item} onSaved={done} />}
        {editing?.kind === 'sell' && <QuantityForm product={editing.item} mode="sell" onSaved={done} />}
        {editing?.kind === 'restock' && <QuantityForm product={editing.item} mode="restock" onSaved={done} />}
      </Modal>
    </div>
  )
}

function ProductForm({ product, onSaved }: { product: Product | null; onSaved: () => void }) {
  const [name, setName] = useState(product?.name ?? '')
  const [description, setDescription] = useState(product?.description ?? '')
  const [price, setPrice] = useState(product ? (product.priceCents / 100).toFixed(2).replace('.', ',') : '')
  const [stock, setStock] = useState(String(product?.stock ?? 0))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { t } = useI18n()

  async function submit(e: FormEvent) {
    e.preventDefault()
    const priceCents = Math.round(Number(price.replace(/\./g, '').replace(',', '.')) * 100)
    if (!price || !Number.isFinite(priceCents) || priceCents < 0) return setError(t('Informe um preço válido.'))
    const qty = Number(stock)
    if (!Number.isInteger(qty) || qty < 0) return setError(t('O estoque precisa ser um número inteiro (0 ou mais).'))
    setBusy(true)
    setError('')
    try {
      await api(product ? `/products/${product.id}` : '/products', {
        method: product ? 'PUT' : 'POST',
        json: { name: name.trim(), description: description.trim() || undefined, priceCents, stock: qty },
      })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Não foi possível salvar.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="field-label">
        {t('Nome')}
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Ex.: Pomada modeladora')} required minLength={2} maxLength={80} />
      </label>
      <label className="field-label">
        <span>{t('Descrição')} <span className="font-normal text-salvia">{t('(opcional)')}</span></span>
        <input className="field" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={240} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="field-label">
          {t('Preço de venda (R$)')}
          <input className="field" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="45,00" required />
        </label>
        <label className="field-label">
          {t('Quantidade em estoque')}
          <input className="field" type="number" min={0} step={1} inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value)} required />
        </label>
      </div>
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy} className="btn-primary self-end">
        {busy ? t('Salvando…') : t('Salvar produto')}
        <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}</span>
      </button>
    </form>
  )
}

function QuantityForm({ product, mode, onSaved }: { product: Product; mode: 'sell' | 'restock'; onSaved: () => void }) {
  const [qty, setQty] = useState(1)
  const [date, setDate] = useState(todayLocal())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { t } = useI18n()
  const sell = mode === 'sell'
  const max = sell ? product.stock : 100000

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api(`/products/${product.id}/${sell ? 'sales' : 'restock'}`, { method: 'POST', json: sell ? { quantity: qty, date } : { quantity: qty } })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Não foi possível registrar.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-broto px-4 py-3 text-sm">
        <span>{t('Em estoque agora:')} <strong>{product.stock}</strong></span>
        <span>{t('Preço:')} <strong>{brl(product.priceCents)}</strong></span>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-2 text-sm font-medium text-ardosia">
          {t('Quantidade')}
          <div className="flex items-center gap-2">
            <button type="button" className="btn-icon" aria-label={t('Diminuir')} onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={16} /></button>
            <input
              aria-label={t('Quantidade')}
              className="field w-24 text-center font-semibold"
              type="number"
              min={1}
              max={max}
              value={qty}
              onChange={(e) => setQty(Math.max(1, Math.min(max, Math.floor(Number(e.target.value) || 1))))}
            />
            <button type="button" className="btn-icon" aria-label={t('Aumentar')} onClick={() => setQty((q) => Math.min(max, q + 1))}><Plus size={16} /></button>
          </div>
        </div>
        {sell && (
          <label className="field-label">
            {t('Data da venda')}
            <input className="field" type="date" max={todayLocal()} value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-borda pt-4">
        <span className="text-sm text-ardosia">
          {sell ? t('Total da venda') : t('Estoque depois da reposição')}
          <span className="ml-2 font-display text-2xl font-bold text-floresta">{sell ? brl(product.priceCents * qty) : product.stock + qty}</span>
        </span>
        <button type="submit" disabled={busy || qty < 1} className="btn-primary">
          {busy ? t('Registrando…') : sell ? t('Registrar venda') : t('Repor estoque')}
          <span className="btn-dot">{busy ? <Loader2 size={16} className="animate-spin" /> : sell ? <ShoppingBag size={16} /> : <PackagePlus size={16} />}</span>
        </button>
      </div>
      {error && <Alert>{error}</Alert>}
    </form>
  )
}
