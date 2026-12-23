/** Tailwind is used for small layout utilities only. The approved design lives in src/styles/design.css (CSS variables, light/dark). */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  corePlugins: { preflight: false },
  theme: { extend: {} },
};
