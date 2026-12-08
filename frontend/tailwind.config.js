/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        tvs: {
          blue: '#18448C',
          darkBlue: '#0F2D5E',
          navy: '#0A1E40',
          red: '#E31E24',
          darkRed: '#B81419',
          lightBlue: '#EAF0FA',
          accent: '#2563EB',
          slate: '#F4F7FB'
        },
        hdfc: {
          blue: '#18448C',
          darkBlue: '#0F2D5E',
          navy: '#0A1E40',
          red: '#E31E24',
          darkRed: '#B81419',
          lightBlue: '#EAF0FA',
          accent: '#2563EB',
          slate: '#F4F7FB'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif']
      }
    },
  },
  plugins: [],
}
