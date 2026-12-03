import { it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import worker from './index'

const env = { DB: {}, ASSETS: { fetch: async () => new Response() } } as never
const api = (path: string, init?: RequestInit) => worker.fetch(new Request(`https://grouppayback.com${path}`, init), env)

it('sends security headers on every API response', async () => {
  const responses = [
    await api('/api/unknown'),
    await api('/api/lists', { method: 'OPTIONS', headers: { Origin: 'https://grouppayback.com' } }),
    await api('/api/lists', { method: 'POST', headers: { Origin: 'https://evil.example' } }),
  ]
  expect(responses.map(r => r.status)).toEqual([404, 204, 403])
  for (const response of responses) {
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect(response.headers.get('X-Frame-Options')).toBe('DENY')
    expect(response.headers.get('Referrer-Policy')).toBe('no-referrer')
    expect(response.headers.get('Strict-Transport-Security')).toContain('max-age=')
    expect(response.headers.get('Content-Security-Policy')).toContain("default-src 'none'")
  }
})

it('ships a content security policy and frame protection with the site', () => {
  const headers = readFileSync('public/_headers', 'utf8')
  expect(headers).toContain("Content-Security-Policy: default-src 'self'")
  expect(headers).toContain("script-src 'self'")
  expect(headers).toContain("frame-ancestors 'none'")
  expect(headers).toContain('X-Content-Type-Options: nosniff')
  expect(headers).toContain('Referrer-Policy: no-referrer')
})
