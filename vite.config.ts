import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Content-Security-Policy for the production build only. Dev mode is excluded
// because @vitejs/plugin-react injects an inline refresh preamble that a strict
// script-src would block. 'unsafe-inline' is limited to style-src because
// Recharts renders inline style attributes; scripts stay 'self'-only, and
// connect-src 'none' backs the "no network" promise. frame-ancestors is
// ignored in <meta> CSP, so it is omitted.
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data:; font-src 'self'; connect-src 'none'; " +
  "object-src 'none'; base-uri 'none'; form-action 'none'"

function cspMeta(): Plugin {
  return {
    name: 'payoffpath-csp-meta',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

// Recharts and its dependencies only load with the lazy PayoffChart chunk.
// Splitting them into a few vendor chunks keeps each file well under the
// 500 kB warning limit and lets the browser cache them apart from app code.
//
// This uses Rolldown's codeSplitting groups rather than manualChunks, which
// is deprecated in Vite 8. With manualChunks the chart groups also captured
// React (a dependency of react-redux), so the entry imported and preloaded
// the chart chunks on first load. A group also takes the dependencies of
// what it matches, so groups run from the bottom of the dependency tree up:
// React first, Recharts last.
const pkg = (names: string) => new RegExp(`[\\\\/]node_modules[\\\\/](?:${names})[\\\\/]`)

const chunkGroups = [
  { name: 'react', test: pkg('react|react-dom|scheduler'), priority: 40 },
  { name: 'chart-math', test: pkg('d3-[a-z-]+|victory-vendor|decimal\\.js(?:-light)?'), priority: 30 },
  {
    name: 'chart-state',
    test: pkg('@reduxjs/toolkit|immer|react-redux|redux|redux-thunk|reselect|use-sync-external-store'),
    priority: 20,
  },
  { name: 'recharts', test: pkg('recharts'), priority: 10 },
]

// https://vite.dev/config/
//
// The production build is served from https://<user>.github.io/payoffpath/, so
// asset URLs need that prefix there. The dev server stays at '/'.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/payoffpath/' : '/',
  plugins: [react(), cspMeta()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: { groups: chunkGroups },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    globals: true,
  },
}))
