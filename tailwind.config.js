/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#4FC3F7",
        primary_dark: "#0288D1",
        background: "#FFFFFF",
        surface: "rgba(255, 255, 255, 0.25)",
        action: "#26C6DA",
        action_alt: "#80CBC4",
        text_primary: "#1A237E",
        text_secondary: "#546E7A",
        alert: "#FF5252",
        success: "#66BB6A",
        warning: "#FFA726"
      },
      fontFamily: {
        poppins: ["Poppins", "sans-serif"],
      },
      borderRadius: {
        xl: "16px",
      },
      boxShadow: {
        card: "0 8px 32px rgba(31, 38, 135, 0.2)",
        elevated: "0 16px 48px rgba(31, 38, 135, 0.3)",
        glow: "0 0 20px rgba(79, 195, 247, 0.5)",
      },
      animation: {
        "float": "float 4s ease-in-out infinite",
        "fade-in": "fade-in 0.6s ease-out forwards",
        "pulse-alert": "pulse-alert 1s infinite",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-12px)" },
        },
        "fade-in": {
          "0%": { opacity: 0, transform: "translateY(20px)" },
          "100%": { opacity: 1, transform: "translateY(0)" },
        },
        "pulse-alert": {
          "0%, 100%": { transform: "scale(1)", opacity: 1 },
          "50%": { transform: "scale(1.05)", opacity: 0.8 },
        }
      }
    },
  },
  plugins: [],
}
