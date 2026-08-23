export default {
  content: [
    './index.html',
    './index.tsx',
    './App.tsx',
    './components/**/*.{ts,tsx}',
    './services/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        'screenplay': ['"Courier Prime"', 'Courier', 'monospace'],
      },
      colors: {
        'paper': '#fcfcfc',
        'paper-dark': '#111111',
      },
      screens: {
        'standalone': { 'raw': '(display-mode: standalone)' },
      },
    },
  },
  plugins: [],
};
