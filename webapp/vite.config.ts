import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves the site from a sub-path named after the repo. The deploy workflow passes
// the real path in BASE_PATH, so renaming the repo can't break asset URLs; the fallback is for local builds.
const PAGES_BASE = process.env.BASE_PATH ?? '/Under-the-Agent-Harness/'

// https://vite.dev/config/
export default defineConfig(({ command, isPreview }) => ({
  plugins: [react()],
  base: command === 'build' || isPreview ? PAGES_BASE : '/',
}))
