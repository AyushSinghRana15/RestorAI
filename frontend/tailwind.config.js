/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Nunito Variable"', 'system-ui', 'sans-serif'] },
      colors: {
        ink: '#3a2e2a', muted: '#75645c', line: '#eee0d0', page: '#fdf7ee',
        accent: { DEFAULT: '#0f766e', dark: '#0b5a54', soft: '#ddf1ed' },
        coral: { DEFAULT: '#f0785a', dark: '#b8432a', soft: '#fde6de' },
        sun: { DEFAULT: '#f5b94a', band: '#fbd27a', dark: '#8a5a00', soft: '#fdf0d3' },
        sky: { DEFAULT: '#6fb3d9', band: '#c5e2f3', dark: '#22638a', soft: '#e1f0f9' },
        mat: '#f3e8d9',
      },
      boxShadow: { soft: '0 1px 2px rgba(94,63,40,.05), 0 8px 24px -12px rgba(94,63,40,.18)', print: '0 2px 4px rgba(94,63,40,.12), 0 24px 48px -20px rgba(94,63,40,.4)' },
    },
  },
  plugins: [],
}
