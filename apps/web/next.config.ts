import type { NextConfig } from 'next'

const webview = '../../packages/services/src/webview'
const shims = `${webview}/node-shims.ts`
// The screen tests use a git server on this machine.
const local = process.env.SHARED_MIND_E2E ? ' http://127.0.0.1:*' : ''
// React needs eval in development only.
const dev = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''

export default {
  poweredByHeader: false,
  // The Docker image carries only what the server uses.
  ...(process.env.STANDALONE && { output: 'standalone' as const, outputFileTracingRoot: new URL('../..', import.meta.url).pathname }),
  agentRules: false,
  experimental: { agentUpgrade: false },
  // `next dev` opened through a Codespace.
  allowedDevOrigins: ['*.app.github.dev'],
  turbopack: {
    root: new URL('../..', import.meta.url).pathname,
    // markitdown-ts was written for Node. Only its in-memory paths run here.
    resolveAlias: {
      ...Object.fromEntries(['fs', 'fs/promises', 'path', 'url', 'util', 'os', 'stream', 'child_process', 'jsdom', 'ai', 'unzipper'].map(name => [name, { browser: shims }])),
      mammoth: { browser: `${webview}/mammoth.ts` },
    },
  },
  // GitHub does not let a page call git, so these three paths pass through this site. Nothing is stored on the way.
  rewrites: async () => [{
    source: '/git/:owner/:repo/:service(info/refs|git-upload-pack|git-receive-pack)',
    destination: 'https://github.com/:owner/:repo/:service',
  }],
  headers: async () => [{
    source: '/:path*',
    headers: [
      {
        key: 'Content-Security-Policy',
        value: `default-src 'self'; script-src 'self' 'unsafe-inline'${dev}; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; connect-src 'self'${local}; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
      },
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
    ],
  }],
} satisfies NextConfig
