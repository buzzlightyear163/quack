// GET /api/code?r=owner/repo&r=owner  → the same GitHub read the page does, from the server.
// Used only when a visitor's own GitHub rate limit is used up. Set GITHUB_TOKEN on Vercel for more headroom.
import { codeCheck } from '../core.js'
import { serverGh } from './_lib.js'

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams
  const links = q.getAll('r').slice(0, 3).map((s) => {
    const [owner, repo] = s.split('/')
    return /^[A-Za-z0-9-]{1,39}$/.test(owner || '') ? { owner, repo: repo && /^[A-Za-z0-9._-]{1,100}$/.test(repo) ? repo : null } : null
  }).filter(Boolean)
  if (!links.length) return res.status(400).json({ error: 'no repo' })
  try {
    const r = await codeCheck(links, serverGh())
    res.setHeader('Cache-Control', r.error ? 'no-store' : 'public, s-maxage=1800, stale-while-revalidate=86400')
    res.status(200).json(r)
  } catch (e) {
    res.status(502).json({ error: 'github' })
  }
}
