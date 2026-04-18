import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        clinical: {
          50: '#eef6f8',
          100: '#d6e8ee',
          300: '#7fb1c2',
          500: '#2f6f86',
          700: '#1f4958',
          900: '#14313b',
        },
      },
      boxShadow: {
        panel: '0 10px 30px rgba(31, 73, 88, 0.08)',
      },
      animation: {
        fadeIn: 'fadeIn 500ms ease-out forwards',
        riseIn: 'riseIn 450ms ease-out forwards',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: 0 },
          '100%': { opacity: 1 },
        },
        riseIn: {
          '0%': { opacity: 0, transform: 'translateY(8px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
