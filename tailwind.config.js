/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // ====================================================================
        // ElectroPro — home-appliance retail palette.
        // Deep steel navy (premium appliance finish) · electric blue (energy)
        // · voltage amber (power accent) · eco emerald · alert red.
        // ====================================================================
        steel: {
          900: '#0A1B2E', // deep navy — headings / sidebar top
          700: '#123A5C', // dark steel — table headers
          600: '#3D6488', // muted steel (readable secondary text)
          500: '#0C7BC4', // signature electric blue (primary)
          300: '#79C7F2', // light sky
          200: '#C0E4F9', // pale sky
          50: '#EAF3FA', // ice
          25: '#F7FBFE', // brushed white
        },
        volt: {
          DEFAULT: '#F59E0B', // voltage amber — accent / warnings
          light: '#FCD34D',
        },
        eco: '#0EA47A', // energy-class emerald — success / paid
        alert: '#E23D4E', // red — danger / debt / overdue
        ink: '#0D1B2A', // near-black navy — body text
      },
      fontFamily: {
        display: ['Sora', 'Inter', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'Cairo', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
        arabic: ['Cairo', 'sans-serif'],
      },
      backgroundImage: {
        'app-sidebar': 'linear-gradient(180deg, #061525 0%, #0B3455 48%, #0E6E8C 100%)',
        'app-header': 'linear-gradient(135deg, #0B3455 0%, #0C7BC4 100%)',
        'app-btn': 'linear-gradient(135deg, #0A5F9E 0%, #0EA5E9 100%)',
        'app-bg': 'linear-gradient(135deg, #F7FBFE 0%, #EAF3FA 55%, #E2EFF9 100%)',
        'app-card': 'linear-gradient(145deg, #FFFFFF 0%, #F7FBFE 100%)',
        'volt-shine': 'linear-gradient(135deg, #F59E0B 0%, #FCD34D 100%)',
        'neon-shine': 'linear-gradient(135deg, #0A5F9E 0%, #0EA5E9 50%, #22D3EE 100%)',
      },
      boxShadow: {
        panel: '0 4px 20px rgba(10, 27, 46, 0.10)',
        'panel-lg': '0 14px 44px rgba(10, 27, 46, 0.20)',
        'panel-inset': 'inset 0 1px 0 rgba(255,255,255,0.55)',
        volt: '0 4px 16px rgba(245, 158, 11, 0.35)',
        neon: '0 6px 22px rgba(14, 165, 233, 0.35)',
      },
      borderColor: {
        steelborder: 'rgba(121, 199, 242, 0.28)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        bloom: {
          '0%': { transform: 'scale(0.96)', opacity: '0.7' },
          '50%': { transform: 'scale(1.02)', opacity: '1' },
          '100%': { transform: 'scale(0.96)', opacity: '0.7' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 0 0 rgba(226, 61, 78, 0.45)' },
          '50%': { boxShadow: '0 0 0 6px rgba(226, 61, 78, 0)' },
        },
        gradientShift: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        // Voltage sweep used on the sidebar brand tile + alert badges.
        spark: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
      },
      animation: {
        shimmer: 'shimmer 2.5s linear infinite',
        float: 'float 6s ease-in-out infinite',
        bloom: 'bloom 4s ease-in-out infinite',
        'pulse-glow': 'pulseGlow 2s ease-in-out infinite',
        'gradient-shift': 'gradientShift 8s ease infinite',
        spark: 'spark 1.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
