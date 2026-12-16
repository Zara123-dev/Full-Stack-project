/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        crm: {
          sidebar: "#0B132B",
          sidebarHover: "#1C2541",
          sidebarActive: "#1E293B",
          sidebarBorder: "#1E293B",
          accent: "#2563EB",
          accentHover: "#1D4ED8",
          accentSoft: "#EFF6FF",
          bg: "#F8FAFC",
          surfaceMuted: "#F1F5F9",
          card: "#FFFFFF",
          border: "#E2E8F0",
          heading: "#0F172A",
          muted: "#64748B",
          subtle: "#94A3B8"
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)',
        'modal': '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
      }
    },
  },
  plugins: [],
}
