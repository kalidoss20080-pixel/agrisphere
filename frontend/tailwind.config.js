/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f1f7f3',
          100: '#dcece2',
          200: '#b9d9c6',
          300: '#8bbfa2',
          400: '#5a9e79',
          500: '#37815b',
          600: '#256746',
          700: '#1d5238',
          800: '#18422e',
          900: '#123324',
          950: '#0a1f15',
        },
        earth: {
          50: '#faf9f5',
          100: '#f3f0e6',
          200: '#e6dfc9',
          300: '#d4c6a4',
          400: '#bda57a',
          500: '#a68757',
          600: '#8f6e44',
          700: '#725537',
          800: '#5d4630',
          900: '#4e3b2a',
        },
        harvest: {
          500: '#d97706',
          600: '#b45309',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Tamil', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
