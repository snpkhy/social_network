import { defineConfig } from 'vitest/config';

// Лише логіка без React Native (конфіг, стан, платформні адаптери з моками).
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
