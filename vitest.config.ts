// Unit tests: small, fast checks of the rules in src/lib (no browser, no database). Run: npm run test:unit
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
});
