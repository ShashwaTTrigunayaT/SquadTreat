import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        swiggy: "#FC8019",
        "swiggy-deep": "#E46E0B",
        dineout: "#5D3FD3",
        verify: "#60B246",
        ink: "#1C1C1C",
        mist: "#F6F7F9",
        // Forkfast-style palette (inner app pages)
        "ff-green": "#0c4a30",
        "ff-green-light": "#14633f",
        "ff-green-dark": "#083522",
        "ff-yellow": "#ffc740",
        "ff-yellow-deep": "#e6b339",
        "ff-yellow-soft": "#ffd97a",
        // Stitch design system (landing page)
        primary: "#C2410C",
        "on-primary": "#FFFFFF",
        "primary-container": "#FC8019",
        "on-primary-container": "#111827",
        "primary-tint": "#FFF7ED",
        "on-primary-tint": "#C2410C",
        secondary: "#5D3FD3",
        "on-secondary": "#FFFFFF",
        "secondary-container": "#F5F3FF",
        "on-secondary-container": "#4C1D95",
        tertiary: "#047857",
        "on-tertiary": "#FFFFFF",
        "tertiary-container": "#ECFDF5",
        "on-tertiary-container": "#065F46",
        error: "#BA1A1A",
        "on-error": "#FFFFFF",
        "error-container": "#FFDAD6",
        "on-error-container": "#93000A",
        background: "#F7F7F8",
        "on-background": "#111827",
        surface: "#F7F7F8",
        "surface-container-lowest": "#FFFFFF",
        "surface-container-low": "#F3F4F6",
        "surface-container": "#E5E7EB",
        "surface-container-high": "#D1D5DB",
        "on-surface": "#111827",
        "on-surface-variant": "#4B5563",
        outline: "#6B7280",
        "outline-variant": "#E5E7EB",
      },
      borderRadius: {
        sm: "8px",
        DEFAULT: "12px",
        md: "12px",
        lg: "16px",
        xl: "24px",
        full: "9999px",
      },
      spacing: {
        "gutter-xs": "4px",
        "gutter-sm": "8px",
        "gutter-md": "16px",
        "gutter-lg": "24px",
        "gutter-xl": "32px",
        section: "40px",
        "page-margin": "32px",
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        display: ["Geist", "ui-sans-serif", "system-ui", "sans-serif"],
        headline: ["Geist", "ui-sans-serif", "system-ui", "sans-serif"],
        title: ["Plus Jakarta Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        body: ["Plus Jakarta Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        label: ["Plus Jakarta Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["Geist Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontSize: {
        "display-lg": [
          "36px",
          { lineHeight: "42px", letterSpacing: "-0.75px", fontWeight: "700" },
        ],
        "headline-lg": [
          "24px",
          { lineHeight: "30px", letterSpacing: "-0.35px", fontWeight: "700" },
        ],
        "headline-md": [
          "20px",
          { lineHeight: "26px", letterSpacing: "-0.25px", fontWeight: "600" },
        ],
        "title-md": [
          "16px",
          { lineHeight: "22px", letterSpacing: "0px", fontWeight: "600" },
        ],
        "body-md": [
          "14px",
          { lineHeight: "21px", letterSpacing: "0px", fontWeight: "400" },
        ],
        "body-sm": [
          "12px",
          { lineHeight: "18px", letterSpacing: "0px", fontWeight: "400" },
        ],
        "label-lg": [
          "14px",
          { lineHeight: "20px", letterSpacing: "0px", fontWeight: "600" },
        ],
        "label-sm": [
          "12px",
          { lineHeight: "16px", letterSpacing: "0.2px", fontWeight: "600" },
        ],
        "mono-lg": [
          "22px",
          { lineHeight: "28px", letterSpacing: "-0.25px", fontWeight: "700" },
        ],
        "mono-md": [
          "14px",
          { lineHeight: "20px", letterSpacing: "0px", fontWeight: "500" },
        ],
        "mono-sm": [
          "12px",
          { lineHeight: "16px", letterSpacing: "0px", fontWeight: "500" },
        ],
      },
      transitionDuration: {
        "state-change": "120ms",
        "surface-enter": "220ms",
      },
      transitionTimingFunction: {
        "state-change": "ease-out",
        "surface-enter": "cubic-bezier(0.2, 0, 0, 1)",
      },
      boxShadow: {
        card: "0 12px 32px -18px rgba(28, 28, 28, 0.28)",
        lift: "0 18px 45px -20px rgba(28, 28, 28, 0.35)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;
