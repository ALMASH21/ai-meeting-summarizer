/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Instrument Sans"',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
        serif: ['"Instrument Serif"', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        paper: {
          DEFAULT: '#F4F0E9',
          soft: '#FAF7F2',
          deep: '#EAE3D7',
        },
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#1B1713',
          soft: '#3B342C',
          muted: '#6F675B',
          faint: '#9C9284',
        },
        line: {
          DEFAULT: '#E4DCCF',
          strong: '#D4C9B8',
        },
        accent: {
          DEFAULT: '#AD4A27',
          deep: '#6B2E16',
          soft: '#F6E1D2',
          wash: '#FBF0E8',
        },
        success: {
          DEFAULT: '#456B51',
          soft: '#E7EFE8',
        },
        warning: {
          DEFAULT: '#94661C',
          soft: '#F7EDD6',
        },
        danger: {
          DEFAULT: '#A63D2C',
          soft: '#F8E3DE',
        },
        info: {
          DEFAULT: '#45607A',
          soft: '#E7EDF3',
        },
      },
      borderRadius: {
        card: '20px',
        panel: '26px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(27 23 19 / 0.03), 0 10px 28px -26px rgb(27 23 19 / 0.28)',
        lift: '0 30px 70px -40px rgb(27 23 19 / 0.38), 0 2px 8px -2px rgb(27 23 19 / 0.06)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'fade-in-up': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.975)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'pulse-ring': {
          '0%': { transform: 'scale(0.88)', opacity: '0.55' },
          '100%': { transform: 'scale(1.75)', opacity: '0' },
        },
      },
      animation: {
        'fade-in': 'fade-in 180ms ease-out both',
        'fade-in-up': 'fade-in-up 260ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'scale-in': 'scale-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'pulse-ring': 'pulse-ring 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
}
