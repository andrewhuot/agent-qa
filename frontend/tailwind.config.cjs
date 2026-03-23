/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#f6f4ef',
        ink: '#1e2a25',
        moss: '#4d6a58',
        clay: '#d2b99d',
        ember: '#c06c47',
      },
      boxShadow: {
        soft: '0 10px 30px rgba(30, 42, 37, 0.12)',
      },
    },
  },
  plugins: [],
};
