import type { ReactNode } from 'react'

export default function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer: ReactNode }) {
  return (
    <main className="bg-kliq flex min-h-svh flex-col items-center justify-center gap-8 px-4 py-12">
      <img src="/logos/kliq-manager-sem-fundo-colorido.svg" alt="kliq manager" className="enter-down h-12 w-auto" />
      <section className="animate-fade-up w-full max-w-[440px] rounded-[28px] border border-borda bg-white p-6 shadow-lift sm:p-9">
        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.025em]">{title}</h1>
        <p className="mt-2 text-ardosia">{subtitle}</p>
        <div className="mt-7">{children}</div>
      </section>
      <p className="text-sm text-ardosia">{footer}</p>
    </main>
  )
}
