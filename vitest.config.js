import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['js/**/*.js', 'scripts/**/*.js'],
      // js/app.js is startup wiring, which runs on import and holds no logic. js/deck.js only loads the libraries
      // into the page, and is checked in a real browser. js/vendor/ is other projects' code.
      exclude: ['js/app.js', 'js/deck.js', 'js/vendor/**'],
      // Minimums only go up.
      thresholds: { branches: 90, functions: 90, lines: 90, statements: 90 },
    },
  },
});
