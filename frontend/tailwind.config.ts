import type { Config } from "tailwindcss"

const config = {
  darkMode: ["class"],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        slideLeft: {
          'from': { transform: 'translateX(0) rotate(0deg)', opacity: '1' },
          'to': { transform: 'translateX(-120%) rotate(-15deg) scale(0.9)', opacity: '0' },
        },
        slideRight: {
          'from': { transform: 'translateX(0) rotate(0deg)', opacity: '1' },
          'to': { transform: 'translateX(120%) rotate(15deg) scale(0.9)', opacity: '0' },
        },
        deckEnter: {
          'from': { transform: 'translateY(50px) scale(0.9)', opacity: '0' },
          'to': { transform: 'translateY(0) scale(1)', opacity: '1' },
        },
        fadeInScaleUp: {
          'from': { opacity: '0', transform: 'scale(0.95)' },
          'to': { opacity: '1', transform: 'scale(1)' },
        },
        splashFadeOut: {
          'from': { opacity: '1' },
          'to': { opacity: '0', visibility: 'hidden' },
        },
        splashScaleIn: {
          '0%': { transform: 'scale(0.8)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        splashFadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
      animation: {
        'slide-left': 'slideLeft 0.3s ease-out forwards',
        'slide-right': 'slideRight 0.4s ease-out forwards',
        'deck-enter': 'deckEnter 0.4s ease-out',
        'fade-in-scale-up': 'fadeInScaleUp 0.2s ease-out',
        'splash-fade-out': 'splashFadeOut 0.5s ease-out 2s forwards', // Starts after 2s, lasts 0.5s
        'splash-scale-in': 'splashScaleIn 0.8s ease-out',
        'splash-fade-in': 'splashFadeIn 0.8s ease-out 0.5s forwards', // Starts after 0.5s
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config

export default config