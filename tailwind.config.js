/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { 950: '#060e24', 900: '#0b1a3d', 800: '#12275a', 700: '#1a3575', 600: '#25468f', 500: '#3a5ba8', 100: '#dfe6f5' },
        gold: { 700: '#9a7424', 600: '#b8892c', 500: '#cfa03c', 400: '#ddb75e', 300: '#e9cf8f', 200: '#f3e3bb', 100: '#faf3e0' },
        ivory: { DEFAULT: '#fbf8f1', 200: '#f5efe2', 300: '#ece3cf' },
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', '"Noto Sans Telugu"', 'Georgia', 'serif'],
        sans: ['"Inter"', '"Noto Sans Telugu"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(11,26,61,.06), 0 8px 24px -8px rgba(11,26,61,.12)',
        lift: '0 2px 4px rgba(11,26,61,.06), 0 20px 40px -12px rgba(11,26,61,.25)',
        gold: '0 0 0 1px rgba(207,160,60,.35), 0 10px 30px -10px rgba(207,160,60,.55)',
      },
      keyframes: {
        shimmer: { '0%': { backgroundPosition: '-200% 0' }, '100%': { backgroundPosition: '200% 0' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        rays: { '0%': { transform: 'rotate(0deg)' }, '100%': { transform: 'rotate(360deg)' } },
        twinkle: { '0%,100%': { opacity: '.2' }, '50%': { opacity: '1' } },
      },
      animation: {
        shimmer: 'shimmer 3s linear infinite',
        float: 'float 6s ease-in-out infinite',
        rays: 'rays 80s linear infinite',
        twinkle: 'twinkle 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
