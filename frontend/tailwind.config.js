/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#090C18',
          900: '#0E1324',
          800: '#161C33',
          700: '#202845',
          600: '#313C5E',
          500: '#4F5973',
          400: '#76809A',
        },
        royal: {
          900: '#2E1A75',
          800: '#40269E',
          700: '#4F32B8',
          600: '#5D40CC',
          500: '#6B4CE0',
          400: '#876BF0',
          300: '#A891FA',
          200: '#CCC0FD',
          100: '#E7E0FF',
          50: '#F4F0FF',
        },
        violet: {
          glow: '#B197FC',
        },
        champagne: {
          700: '#7E5E24',
          600: '#9F7A33',
          500: '#C29A47',
          400: '#D8B567',
          300: '#E6CD8F',
          200: '#F1E2BB',
          100: '#F8F0DC',
          50: '#FCF8EE',
        },
        'soft-lavender': '#F3EEFF',
        'warm-ivory': '#FBF8F2',
        cream: '#F6EFE3',
        silk: '#FAF5EC',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Playfair Display"', '"Cormorant Garamond"', 'Georgia', 'serif'],
        display: ['"Cormorant Garamond"', '"Playfair Display"', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 2px 6px rgba(14, 19, 36, 0.03), 0 10px 30px -10px rgba(46, 26, 117, 0.09), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
        'card-hover': '0 4px 12px rgba(14, 19, 36, 0.05), 0 20px 44px -12px rgba(93, 64, 204, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.96)',
        glow: '0 8px 28px -6px rgba(107, 76, 224, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.25)',
        'gold-glow': '0 8px 28px -6px rgba(194, 154, 71, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.5)',
        nav: '0 16px 48px -12px rgba(9, 12, 24, 0.42)',
      },
      borderRadius: {
        '2xl': '1.0625rem',
        '3xl': '1.5rem',
      },
      backgroundImage: {
        'royal-gradient': 'linear-gradient(135deg, #5638C7 0%, #6B4CE0 48%, #9074F5 100%)',
        'gold-gradient': 'linear-gradient(135deg, #C79F4B 0%, #EED492 48%, #BF943E 100%)',
        'navy-gradient': 'linear-gradient(160deg, #0D1020 0%, #161533 48%, #221747 100%)',
      },
      animation: {
        'float-slow': 'floatSlow 9s ease-in-out infinite',
        'pulse-soft': 'pulseSoft 3.5s ease-in-out infinite',
        shimmer: 'shimmer 1.8s linear infinite',
      },
      keyframes: {
        floatSlow: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '0.55' },
          '50%': { opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};
