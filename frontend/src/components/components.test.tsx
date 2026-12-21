import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import BrandIntro from './brand/BrandIntro'
import { HBarList, Heatmap, Legend, StackedBars } from './charts'
import { Alert, EmptyState, Modal, PasswordInput, Spinner, useConfirm } from './ui'
import { wideScreen } from '../test/utils'
import userEvent from '@testing-library/user-event'

describe('BrandIntro', () => {
  it('mostra o produto embaixo e chama onReveal/onDone no tempo certo', () => {
    vi.useFakeTimers()
    const onReveal = vi.fn()
    const onDone = vi.fn()
    const { unmount } = render(<BrandIntro product="manager" onReveal={onReveal} onDone={onDone} />)
    expect(screen.getByRole('status', { name: 'Carregando kliq manager' })).toBeInTheDocument()
    expect(screen.getByText('manager')).toBeInTheDocument()
    expect(screen.getByText('clique!')).toBeInTheDocument()
    expect(document.body).toHaveClass('intro-lock')
    expect(document.documentElement).toHaveClass('intro-lock')
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0)
    // Roda do mouse, toque e teclas de rolagem não mexem na página por trás
    const wheel = new WheelEvent('wheel', { cancelable: true })
    window.dispatchEvent(wheel)
    expect(wheel.defaultPrevented).toBe(true)
    const touch = new Event('touchmove', { cancelable: true })
    window.dispatchEvent(touch)
    expect(touch.defaultPrevented).toBe(true)
    const key = new KeyboardEvent('keydown', { key: 'PageDown', cancelable: true })
    window.dispatchEvent(key)
    expect(key.defaultPrevented).toBe(true)
    const letter = new KeyboardEvent('keydown', { key: 'a', cancelable: true })
    window.dispatchEvent(letter)
    expect(letter.defaultPrevented).toBe(false)

    act(() => vi.advanceTimersByTime(3400))
    expect(onReveal).toHaveBeenCalledOnce()
    expect(onDone).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1100))
    expect(onDone).toHaveBeenCalledOnce()
    expect(document.body).not.toHaveClass('intro-lock')
    expect(document.documentElement).not.toHaveClass('intro-lock')
    const after = new WheelEvent('wheel', { cancelable: true })
    window.dispatchEvent(after)
    expect(after.defaultPrevented).toBe(false)
    unmount()
    vi.useRealTimers()
  })

  it('funciona sem produto e sem onReveal', () => {
    vi.useFakeTimers()
    const onDone = vi.fn()
    const { unmount } = render(<BrandIntro tagline="" onDone={onDone} />)
    expect(screen.getByRole('status', { name: 'Carregando kliq' })).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(5000))
    expect(onDone).toHaveBeenCalled()
    unmount()
    vi.useRealTimers()
  })
})

describe('ui', () => {
  it('Modal abre, fecha pelo botão e só renderiza o conteúdo aberto', () => {
    const onClose = vi.fn()
    const { rerender } = render(<Modal open={false} title="Teste" onClose={onClose}><p>conteúdo</p></Modal>)
    expect(screen.queryByText('conteúdo')).not.toBeInTheDocument()
    rerender(<Modal open title="Teste" onClose={onClose}><p>conteúdo</p></Modal>)
    expect(screen.getByText('conteúdo')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(onClose).toHaveBeenCalled()
    rerender(<Modal open={false} title="Teste" onClose={onClose}><p>conteúdo</p></Modal>)
    expect(screen.queryByText('conteúdo')).not.toBeInTheDocument()
  })

  it('Modal aberto trava a rolagem da página, inclusive com dois abertos', () => {
    const html = document.documentElement
    const two = (a: boolean, b: boolean) => (
      <>
        <Modal open={a} title="A" onClose={() => {}}><p>a</p></Modal>
        <Modal open={b} title="B" onClose={() => {}}><p>b</p></Modal>
      </>
    )
    const { rerender } = render(two(true, false))
    expect(html).toHaveClass('scroll-lock')
    rerender(two(true, true))
    rerender(two(true, false))
    expect(html).toHaveClass('scroll-lock')
    rerender(two(false, false))
    expect(html).not.toHaveClass('scroll-lock')
  })

  it('Alert, Spinner e EmptyState', () => {
    render(
      <>
        <Alert>Erro!</Alert>
        <Alert tone="success">Salvo</Alert>
        <Spinner />
        <EmptyState title="Vazio">Nada aqui</EmptyState>
        <EmptyState title="Só título" />
      </>,
    )
    expect(screen.getAllByRole('alert')).toHaveLength(2)
    expect(screen.getByText('Carregando…')).toBeInTheDocument()
    expect(screen.getByText('Nada aqui')).toBeInTheDocument()
  })
})

describe('charts', () => {
  const data = [
    { label: 'jul', total: 'R$ 10', parts: [{ name: 'Serviços', value: 800, color: '#000', display: 'R$ 8' }, { name: 'Produtos', value: 200, color: '#111', display: 'R$ 2' }], extra: '2 cancelamentos' },
    { label: 'ago', total: 'R$ 0', parts: [{ name: 'Serviços', value: 0, color: '#000', display: 'R$ 0' }, { name: 'Produtos', value: 0, color: '#111', display: 'R$ 0' }] },
  ]

  it('StackedBars mostra tooltip ao passar o mouse, focar e tocar', () => {
    wideScreen()
    render(<StackedBars data={data} />)
    const bar = screen.getByRole('button', { name: /jul: R\$ 10/ })
    fireEvent.mouseEnter(bar)
    expect(screen.getByRole('tooltip')).toHaveTextContent('2 cancelamentos')
    fireEvent.mouseLeave(bar)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    fireEvent.focus(bar)
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
    fireEvent.blur(bar)
    fireEvent.click(bar)
    expect(screen.getByRole('tooltip')).toBeInTheDocument()
    fireEvent.click(bar)
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('StackedBars no celular vira linhas que abrem o detalhe', () => {
    render(<StackedBars data={data} />)
    const row = screen.getByRole('button', { name: /jul: R\$ 10/ })
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
    fireEvent.click(row)
    expect(row).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('2 cancelamentos')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /ago: R\$ 0/ }))
    expect(screen.queryByText('2 cancelamentos')).not.toBeInTheDocument()
  })

  it('HBarList, Legend e Heatmap', () => {
    const { rerender } = render(<HBarList items={[]} empty="Nada" />)
    expect(screen.getByText('Nada')).toBeInTheDocument()
    rerender(
      <>
        <Legend items={[{ label: 'Serviços', color: '#000' }]} />
        <HBarList items={[{ label: 'Corte', value: 10, display: 'R$ 10', sub: '2×' }, { label: 'Barba', value: 5, display: 'R$ 5' }]} />
        <Heatmap
          rows={[{ id: 's1', name: 'Corte' }, { id: 's2', name: 'Barba' }]}
          cols={[{ id: 'p1', name: 'Ana Souza' }]}
          cell={(r) => (r === 's1' ? { value: 4, display: '4×', sub: 'R$ 40' } : r === 's2' ? { value: 1, display: '1×', sub: 'R$ 5' } : null)}
        />
        <Heatmap rows={[{ id: 'x', name: 'Nada' }]} cols={[{ id: 'p1', name: 'Ana' }]} cell={() => null} />
      </>,
    )
    expect(screen.getByText('Serviços')).toBeInTheDocument()
    expect(screen.getByText('2×')).toBeInTheDocument()
    expect(screen.getByText('4×')).toBeInTheDocument()
    expect(screen.getByTitle('Ana não fez Nada')).toBeInTheDocument()
  })
})

describe('formulários e confirmação', () => {
  it('PasswordInput mostra e oculta a senha', async () => {
    const user = userEvent.setup()
    render(<label>Senha<PasswordInput defaultValue="segredo" /></label>)
    const input = screen.getByLabelText('Senha')
    expect(input).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(input).toHaveAttribute('type', 'text')
    await user.click(screen.getByRole('button', { name: 'Ocultar senha' }))
    expect(input).toHaveAttribute('type', 'password')
  })

  it('useConfirm resolve true ao confirmar e false ao voltar ou fechar', async () => {
    const user = userEvent.setup()
    const results: boolean[] = []
    function Demo() {
      const [dialog, ask] = useConfirm()
      return (
        <>
          <button type="button" onClick={async () => results.push(await ask({ title: 'Apagar?', message: 'Some de vez.', confirmLabel: 'Apagar' }))}>abrir</button>
          <button type="button" onClick={async () => results.push(await ask({ title: 'Salvar?', message: 'Ok?', confirmLabel: 'Salvar', tone: 'default' }))}>abrir2</button>
          {dialog}
        </>
      )
    }
    render(<Demo />)
    await user.click(screen.getByText('abrir'))
    expect(screen.getByRole('heading', { name: 'Apagar?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Apagar' }))
    await user.click(screen.getByText('abrir'))
    await user.click(screen.getByRole('button', { name: 'Voltar' }))
    await user.click(screen.getByText('abrir2'))
    await user.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(results).toEqual([true, false, false])
  })
})
