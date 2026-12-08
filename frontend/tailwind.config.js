/** @type {import('tailwindcss').Config} */
// Cores e tipografia do Kliq Design System (Manual de marca v1.0)
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        noite: '#031C04',
        'noite-2': '#0A2A0C',
        musgo: '#1D302C',
        ardosia: '#435559',
        salvia: '#6B8383',
        'salvia-clara': '#8FA5A5',
        floresta: '#195609',
        folha: '#87C53A',
        'folha-simbolo': '#4E9A3A',
        lima: '#B2E32A',
        nevoa: '#F6F8F4',
        broto: '#F1F6EC',
        'broto-borda': '#DCE9CF',
        borda: '#E3EAE0',
        'borda-forte': '#DCE3DD',
        'borda-escura': '#1F3A22',
      },
      fontFamily: {
        display: ['Sora', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(3,28,4,.04), 0 16px 36px -24px rgba(25,86,9,.3)',
        lift: '0 1px 2px rgba(3,28,4,.04), 0 24px 48px -24px rgba(25,86,9,.28)',
        'glow-green': '0 14px 30px -14px rgba(25,86,9,.6)',
      },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(16px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: {
        'fade-up': 'fade-up .6s cubic-bezier(.16,1,.3,1) both',
      },
    },
  },
  plugins: [],
}
