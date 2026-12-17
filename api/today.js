// GET /api/today → every quantum-meta coin on Solana and BNB Chain from the last 24 h, checked with the same rules.
// Cached at the edge for 15 minutes, so DexScreener, the RPC and GitHub see one scan per region.
import { getJson, pairInfo, full, pool } from './_lib.js'

const QUERIES = ['quantum', 'post quantum', 'pqc', 'qubit', 'q-day', 'quantum resistant', 'quantum proof', 'quantum inu', 'quantum cat']
const NAME = /quantum|qubit|\bq[-\s]?day\b|post[-\s]?q|\bpq[a-z]{0,4}\b|\bshor\b|lattice|\bqrl\b|q\/acc|op_cat/i
// Quantum-meta coins whose name doesn't say quantum (e.g. coins launched through pqc.market).
const WATCH = ['B2hcnpjxy68KAmUqZW3ijHfcwmkgkW3i6iEmGZoG5y3x']

export default async function handler(req, res) {
  try {
    const now = Date.now()
    const got = await Promise.allSettled([
      ...QUERIES.map((q) => getJson('https://api.dexscreener.com/latest/dex/search?q=' + encodeURIComponent(q), { timeout: 6000 })),
      getJson('https://api.dexscreener.com/tokens/v1/solana/' + WATCH.join(','), { timeout: 6000 }),
    ])
    const pairs = got.flatMap((r, i) => (r.status !== 'fulfilled' ? [] : i < QUERIES.length ? r.value.pairs || [] : (Array.isArray(r.value) ? r.value : []).map((p) => ({ ...p, _watch: true }))))
    const by = new Map()
    for (const p of pairs) {
      const b = p.baseToken
      if ((p.chainId !== 'solana' && p.chainId !== 'bsc') || !b || !b.address) continue
      if (!p._watch && !NAME.test(`${b.name} ${b.symbol}`)) continue
      const prev = by.get(b.address)
      if (!prev || (p.volume?.h24 || 0) > (prev.volume?.h24 || 0)) by.set(b.address, { ...p, _watch: p._watch || prev?._watch })
    }
    const all = [...by.values()]
    const within = (h) => all.filter((p) => p._watch ? (p.volume?.h24 || 0) > 0 : p.pairCreatedAt && now - p.pairCreatedAt < h * 3600e3)
    let window = 24
    let picked = within(24)
    if (picked.length < 10) { window = 72; picked = within(72) }
    // Up to 32 coins: the busiest BNB Chain coins get up to 8 seats, Solana fills the rest.
    const byVol = (a, b) => (b.volume?.h24 || 0) - (a.volume?.h24 || 0)
    const bsc = picked.filter((p) => p.chainId === 'bsc').sort(byVol).slice(0, 8)
    const sol = picked.filter((p) => p.chainId !== 'bsc').sort(byVol).slice(0, 32 - bsc.length)
    picked = [...sol, ...bsc].sort(byVol)

    const rows = await pool(picked, 6, async (p) => {
      const pair = pairInfo(p)
      const r = await full({ ca: pair.mint }, { pair, site: { bundles: 6, docs: 2, timeout: 5000 } })
      const v = r.result
      return {
        chain: pair.chain, mint: pair.mint, name: pair.name, symbol: pair.symbol, image: pair.image || r.coin?.image || null,
        mcap: pair.mcap, vol: pair.vol, created: pair.created, dex: pair.dex,
        site: r.site?.host || null, repo: r.code?.found ? r.code.repo : null,
        verdict: v.verdict, score: v.score, clear: v.clear, headline: v.headline,
        s: Object.fromEntries(Object.entries(v.signals).map(([k, x]) => [k, x.s])),
      }
    })
    const coins = rows.filter((x) => x && x.mint && !x.error)
    const counts = { REAL: 0, PARTIAL: 0, QUACKERY: 0 }
    for (const c of coins) counts[c.verdict]++
    res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=900, stale-while-revalidate=86400')
    res.status(200).json({ at: new Date().toISOString(), window, total: coins.length, counts, coins })
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store')
    res.status(502).json({ error: 'scan failed' })
  }
}
