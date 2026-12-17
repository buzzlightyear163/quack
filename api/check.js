// GET /api/check?ca=<Solana mint or BNB Chain 0x address>  or  ?url=<site or GitHub link>
// Reads the coin, its metadata, its site and the chain. The page reads GitHub itself.
import { read, isCA } from './_lib.js'

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams
  const ca = (q.get('ca') || '').trim()
  const url = (q.get('url') || '').trim()
  if (!ca && !url) return res.status(400).json({ error: 'Paste a CA, a site or a GitHub link.' })
  if (ca && !isCA(ca)) return res.status(400).json({ error: 'That isn’t a Solana or BNB Chain address. Paste the coin’s CA.' })
  try {
    const r = await read({ ca: ca || null, url: url || null })
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=600, stale-while-revalidate=3600')
    res.status(200).json(r)
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(502).json({ error: 'Could not read that coin right now. Try again in a moment.' })
  }
}
