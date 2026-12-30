import { execSync } from 'node:child_process'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Which build this is: the commit's first 8 characters (CI's GITHUB_SHA,
// Vercel's, else the local checkout). Shown next to the version in the
// sidebar and sent in X-App-Build for Portal Versions.
function buildCommit() {
  const sha = process.env.GITHUB_SHA || process.env.VERCEL_GIT_COMMIT_SHA
  if (sha) return sha.slice(0, 8)
  try {
    return execSync('git rev-parse --short=8 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return ''
  }
}

// The Content-Security-Policy of the built console (PCI SSS web): scripts
// only from our own server, data only to our API (and its live channel), so
// an injected script can't run or send data elsewhere. Google Fonts is the
// one outside origin (index.html). Not in dev, where Vite's hot reload needs
// inline scripts. public/.htaccess sends the headers a <meta> tag can't.
function contentSecurityPolicy() {
  let policy = ''
  return {
    name: 'content-security-policy',
    apply: 'build',
    configResolved(config) {
      const base = config.env.VITE_API_BASE_URL
      if (!base) throw new Error('VITE_API_BASE_URL is not set: add it to .env.local')
      const api = new URL(base).origin
      const socket = api.replace(/^http/, 'ws')
      policy = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        `img-src 'self' data: blob: ${api}`,
        "font-src 'self' data: https://fonts.gstatic.com",
        `connect-src 'self' ${api} ${socket}`,
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ')
    },
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }],
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), contentSecurityPolicy()],
  define: {
    __BUILD_COMMIT__: JSON.stringify(buildCommit()),
    // When this bundle was built, sent with the commit in X-App-Build (Portal Versions).
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
