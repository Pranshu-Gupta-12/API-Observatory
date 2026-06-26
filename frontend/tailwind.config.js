export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: '#0D0F14',
        surface: '#141720',
        elevated: '#1E2235',
        border: '#2A3050',
        muted: '#94A3B8',
        accent: '#3B82F6',
        up: '#10B981',
        down: '#EF4444',
        warn: '#F59E0B',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
