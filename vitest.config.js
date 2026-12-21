import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['js/**/*.js', 'scripts/**/*.js'],
      // Startup wiring only: it runs on import and holds no logic.
      exclude: ['js/app.js'],
      // Minimums only go up.
      thresholds: { branches: 90, functions: 90, lines: 90, statements: 90 },
    },
  },
});
