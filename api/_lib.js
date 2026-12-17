// Server side of QUACK: reads a coin on Solana or BNB Chain (DexScreener + RPC + its metadata), its site and the chain.
// The rules themselves live in ../core.js, shared with the page.
import crypto from 'node:crypto'
import { scanText, mergeScans, repoLinks, codeCheck, verdict } from '../core.js'

const UA = 'Mozilla/5.0 (compatible; QUACKcheck/1.0; +https://quackcheck.fun)'
const RPCS = ['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com']
const BSC_RPCS = ['https://bsc-rpc.publicnode.com', 'https://bsc-dataseed.bnbchain.org', 'https://bsc-dataseed1.binance.org']

export async function get(url, { timeout = 6000, max = 2_500_000, accept = '*/*', headers = {} } = {}) {
  const ctl = new AbortController()
  const t = setTimeout(() => ctl.abort(), timeout)
  try {
    const r = await fetch(url, { signal: ctl.signal, redirect: 'follow', headers: { 'user-agent': UA, accept, ...headers } })
    const chunks = []
    let size = 0
    if (r.body) {
      const reader = r.body.getReader()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        size += value.length
        if (size > max) {
          chunks.push(Buffer.from(value.slice(0, value.length - (size - max))))
          try { await reader.cancel() } catch {}
          break
        }
        chunks.push(Buffer.from(value))
      }
    }
    return { ok: r.ok, status: r.status, url: r.url || url, type: r.headers.get('content-type') || '', headers: r.headers, text: Buffer.concat(chunks).toString('utf8') }
  } finally {
    clearTimeout(t)
  }
}

export async function getJson(url, opts = {}) {
  const r = await get(url, { accept: 'application/json', ...opts })
  if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`)
  return JSON.parse(r.text)
}

export async function rpc(method, params, urls = RPCS) {
  let last
  for (const u of urls) {
    try {
      const ctl = new AbortController()
      const t = setTimeout(() => ctl.abort(), 7000)
      const r = await fetch(u, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
      clearTimeout(t)
      const j = await r.json()
      if (j.error) throw new Error(j.error.message)
      return j.result
    } catch (e) {
      last = e
    }
  }
  throw last || new Error('rpc failed')
}

/** JSON-RPC batch on BNB Chain. calls = [[method, params], ...] → results in the same order (null where a call failed). */
export async function evmBatch(calls) {
  if (!calls.length) return []
  let last
  for (const u of BSC_RPCS) {
    try {
      const ctl = new AbortController()
      const t = setTimeout(() => ctl.abort(), 7000)
      const body = calls.map(([method, params], id) => ({ jsonrpc: '2.0', id, method, params }))
      const r = await fetch(u, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
      clearTimeout(t)
      const j = await r.json()
      if (!Array.isArray(j)) throw new Error('no batch')
      const out = new Array(calls.length).fill(null)
      for (const x of j) if (x && typeof x.id === 'number' && !x.error) out[x.id] = x.result
      return out
    } catch (e) {
      last = e
    }
  }
  throw last || new Error('bsc rpc failed')
}

// ---------- base58 + PDA (no dependencies) ----------
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
export function b58decode(s) {
  let n = 0n
  for (const c of s) {
    const i = B58.indexOf(c)
    if (i < 0) throw new Error('not base58')
    n = n * 58n + BigInt(i)
  }
  const out = []
  while (n > 0n) { out.unshift(Number(n & 255n)); n >>= 8n }
  for (const c of s) { if (c === '1') out.unshift(0); else break }
  return Uint8Array.from(out)
}
export function b58encode(b) {
  let n = 0n
  for (const x of b) n = (n << 8n) | BigInt(x)
  let s = ''
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n }
  for (const x of b) { if (x === 0) s = '1' + s; else break }
  return s
}
const P = 2n ** 255n - 19n
const md = (a) => { a %= P; return a < 0n ? a + P : a }
const pw = (b, e) => { let r = 1n; b = md(b); while (e > 0n) { if (e & 1n) r = (r * b) % P; b = (b * b) % P; e >>= 1n } return r }
const D = md(-121665n * pw(121666n, P - 2n))
function onCurve(bytes) {
  const b = Uint8Array.from(bytes)
  b[31] &= 0x7f
  let y = 0n
  for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(b[i])
  if (y >= P) return false
  const y2 = (y * y) % P
  const x2 = (md(y2 - 1n) * pw(md(D * y2 + 1n), P - 2n)) % P
  return x2 === 0n || pw(x2, (P - 1n) / 2n) === 1n
}
export function findPda(seeds, programId) {
  for (let bump = 255; bump >= 0; bump--) {
    const h = crypto.createHash('sha256')
    for (const s of seeds) h.update(s)
    h.update(Uint8Array.of(bump)).update(programId).update(Buffer.from('ProgramDerivedAddress'))
    const d = h.digest()
    if (!onCurve(d)) return b58encode(d)
  }
  throw new Error('no pda')
}

export const isAddress = (s) => {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || '')) return false
  try { return b58decode(s).length === 32 } catch { return false }
}
export const isEvm = (s) => /^0x[0-9a-fA-F]{40}$/.test(s || '')
/** 'solana' | 'bsc' | null */
export const chainOf = (s) => (isEvm(s) ? 'bsc' : isAddress(s) ? 'solana' : null)
export const isCA = (s) => !!chainOf(s)

// ---------- coin ----------
const META_PID = 'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s'
const TOKEN22 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'

function borshStr(buf, o) {
  const len = buf.readUInt32LE(o)
  return [buf.slice(o + 4, o + 4 + Math.min(len, 400)).toString('utf8').replace(/\0+$/g, '').trim(), o + 4 + len]
}

const ipfsPath = (u) => { const m = /\/ipfs\/(.+)$/.exec(u) || /^ipfs:\/\/(.+)$/.exec(u); return m ? m[1] : null }
async function fetchMetaJson(uri) {
  if (!uri || !/^(https?|ipfs):\/\//.test(uri)) return null
  const p = ipfsPath(uri)
  const tries = p
    ? [uri.startsWith('ipfs://') ? null : uri, 'https://pump.mypinata.cloud/ipfs/' + p, 'https://ipfs.io/ipfs/' + p, 'https://dweb.link/ipfs/' + p, 'https://gateway.pinata.cloud/ipfs/' + p].filter(Boolean)
    : [uri]
  // Race the gateways: IPFS is slow and flaky, the first good answer wins.
  try {
    return await Promise.any([...new Set(tries)].map(async (u) => {
      const r = await get(u, { timeout: 6000, max: 400_000, accept: 'application/json' })
      if (!r.ok) throw new Error(String(r.status))
      return JSON.parse(r.text)
    }))
  } catch {
    return null
  }
}

export async function metadata(mint) {
  const acc = await rpc('getAccountInfo', [mint, { encoding: 'jsonParsed' }])
  const v = acc && acc.value
  if (!v) return { exists: false }
  const parsed = v.data && v.data.parsed
  const info = (parsed && parsed.info) || {}
  const out = {
    exists: true,
    isMint: parsed ? parsed.type === 'mint' : false,
    program: v.owner === TOKEN22 ? 'Token-2022' : v.owner === 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA' ? 'SPL Token' : v.owner,
    mintAuthority: info.mintAuthority || null,
    freezeAuthority: info.freezeAuthority || null,
    supply: info.supply || null,
    decimals: info.decimals ?? null,
    executable: !!v.executable,
  }
  const ext = (info.extensions || []).find((e) => e.extension === 'tokenMetadata')
  if (ext && ext.state) Object.assign(out, { name: ext.state.name, symbol: ext.state.symbol, uri: ext.state.uri })
  if (!out.uri && out.isMint) {
    try {
      const pda = findPda([Buffer.from('metadata'), b58decode(META_PID), b58decode(mint)], b58decode(META_PID))
      const m = await rpc('getAccountInfo', [pda, { encoding: 'base64' }])
      if (m && m.value) {
        const buf = Buffer.from(m.value.data[0], 'base64')
        let o = 1 + 32 + 32
        let name, symbol, uri
        ;[name, o] = borshStr(buf, o)
        ;[symbol, o] = borshStr(buf, o)
        ;[uri, o] = borshStr(buf, o)
        Object.assign(out, { name, symbol, uri })
      }
    } catch {}
  }
  out.json = await fetchMetaJson(out.uri)
  return out
}

// ABI string (or bytes32) from an eth_call result
function abiStr(hex) {
  if (typeof hex !== 'string' || hex.length < 66) return null
  const b = Buffer.from(hex.slice(2), 'hex')
  try {
    if (b.length >= 96) {
      const off = Number(b.readBigUInt64BE(24)), len = Number(b.readBigUInt64BE(off + 24))
      if (off + 32 + len <= b.length && len < 200) return b.slice(off + 32, off + 32 + len).toString('utf8').replace(/\0+/g, '').trim() || null
    }
    return b.slice(0, 32).toString('utf8').replace(/\0+/g, '').trim() || null
  } catch { return null }
}

/** A BEP-20 on BNB Chain: is there a contract, and what does it call itself? */
export async function evmMeta(addr) {
  const [code, name, symbol] = await evmBatch([
    ['eth_getCode', [addr, 'latest']],
    ['eth_call', [{ to: addr, data: '0x06fdde03' }, 'latest']],
    ['eth_call', [{ to: addr, data: '0x95d89b41' }, 'latest']],
  ])
  const exists = typeof code === 'string' && code.length > 2
  const n = abiStr(name), sy = abiStr(symbol)
  return { exists, isMint: exists && !!(n || sy), program: exists ? 'BEP-20' : null, name: n, symbol: sy, mintAuthority: null, json: null }
}

export async function dex(mint, chain = 'solana') {
  const pairs = await getJson(`https://api.dexscreener.com/tokens/v1/${chain}/${mint}`, { timeout: 6000 })
  if (!Array.isArray(pairs) || !pairs.length) return null
  const p = pairs.slice().sort((a, b) => (b.liquidity?.usd || 0) + (b.volume?.h24 || 0) - (a.liquidity?.usd || 0) - (a.volume?.h24 || 0))[0]
  const info = pairs.map((x) => x.info).find(Boolean) || {}
  return pairInfo(p, info)
}

export function pairInfo(p, info = p.info || {}) {
  return {
    chain: p.chainId === 'bsc' ? 'bsc' : 'solana',
    mint: p.baseToken?.address,
    name: p.baseToken?.name,
    symbol: p.baseToken?.symbol,
    dex: p.dexId,
    url: p.url,
    mcap: p.marketCap ?? p.fdv ?? null,
    vol: p.volume?.h24 ?? null,
    liq: p.liquidity?.usd ?? null,
    change: p.priceChange?.h24 ?? null,
    created: p.pairCreatedAt || null,
    image: info.imageUrl || null,
    websites: (info.websites || []).map((w) => w.url).filter(Boolean),
    socials: (info.socials || []).map((s) => s.url).filter(Boolean),
  }
}

// ---------- site ----------
const SOCIAL = /(^|\.)(x\.com|twitter\.com|t\.me|telegram\.me|discord\.gg|discord\.com|pump\.fun|dexscreener\.com|birdeye\.so|solscan\.io|bscscan\.com|flap\.sh|four\.meme|pancakeswap\.finance|ave\.ai|debot\.ai|binance\.com|axiom\.trade|photon-sol\.tinyastro\.io|gmgn\.ai|jup\.ag|raydium\.io|instagram\.com|tiktok\.com|youtube\.com|youtu\.be|github\.com|linktr\.ee|medium\.com)$/i
export function pickSite(urls) {
  for (const u of urls || []) {
    try {
      const h = new URL(u).hostname
      if (!SOCIAL.test(h)) return u
    } catch {}
  }
  return null
}

function safeUrl(u) {
  let x
  try { x = new URL(/^https?:\/\//i.test(u) ? u : 'https://' + u) } catch { return null }
  if (!/^https?:$/.test(x.protocol)) return null
  const h = x.hostname.toLowerCase()
  if (!h.includes('.') || /^(localhost|.*\.local|.*\.internal|.*\.localhost)$/.test(h)) return null
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':') || h.startsWith('[')) return null
  if (x.port && !['80', '443'].includes(x.port)) return null
  return x
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' }
function htmlText(html) {
  const metas = []
  html.replace(/<meta[^>]+(?:name|property)=["'](?:description|og:description|twitter:description|og:title)["'][^>]*>/gi, (m) => {
    const c = /content=["']([^"']*)["']/i.exec(m)
    if (c) metas.push(c[1])
    return m
  })
  const title = (/<title[^>]*>([^<]*)<\/title>/i.exec(html) || [])[1] || ''
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
  const text = [title, ...metas, body].join(' \n ')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z0-9]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e.toLowerCase()] ?? m))
    .replace(/\s+/g, ' ')
    .trim()
  return { title: title.trim(), text }
}

const hrefs = (html, base) => {
  const out = []
  html.replace(/\bhref=["']([^"'#]+)["']/gi, (m, h) => { try { out.push(new URL(h, base).href) } catch {} return m })
  return out
}
const scriptSrcs = (html, base) => {
  const out = []
  html.replace(/<script[^>]+src=["']([^"']+)["']/gi, (m, h) => { try { out.push(new URL(h, base).href) } catch {} return m })
  return out
}
const inlineScripts = (html) => {
  const out = []
  html.replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, (m, c) => { if (c.length > 40) out.push(c); return m })
  return out.join('\n')
}

const DOCS = /\/(?:docs?|documentation|whitepaper|litepaper|tech|technology|security|how-it-works|how|about|prove|verify|faq|protocol|spec)(?:[\/?#]|$)/i

/** Read a project's site: the page, up to 3 docs pages and its JS bundles (where SPA text lives). */
export async function readSite(input, { bundles = 12, docs = 3, timeout = 7000 } = {}) {
  const u = safeUrl(input)
  if (!u) return { ok: false, url: input, error: 'not a public web address' }
  let r
  try {
    r = await get(u.href, { timeout, max: 2_000_000, accept: 'text/html,application/xhtml+xml' })
  } catch (e) {
    return { ok: false, url: u.href, error: 'the site did not answer' }
  }
  if (!r.ok) return { ok: false, url: u.href, status: r.status, error: `the site answered ${r.status}` }
  const final = safeUrl(r.url) || u
  const html = r.text
  const { title, text } = htmlText(html)
  const links = hrefs(html, final.href)
  const pages = [{ url: final.href, chars: text.length }]
  let docsText = ''
  const docLinks = [...new Set(links.filter((l) => { try { const x = new URL(l); return x.hostname === final.hostname && DOCS.test(x.pathname) && x.href !== final.href } catch { return false } }))].slice(0, docs)
  if (!docLinks.length && docs) docLinks.push(new URL('/docs', final.origin).href)
  const docRes = await Promise.all(docLinks.map((l) => get(l, { timeout: 5000, max: 1_500_000, accept: 'text/html' }).catch(() => null)))
  docRes.forEach((d, i) => {
    if (d && d.ok && /html/i.test(d.type)) {
      const t = htmlText(d.text)
      docsText += ' \n ' + t.text
      links.push(...hrefs(d.text, docLinks[i]))
      pages.push({ url: docLinks[i], chars: t.text.length })
    }
  })
  // JS bundles: single-page sites keep all their text here.
  const srcs = [...new Set(scriptSrcs(html, final.href))]
    .filter((s) => { try { const h = new URL(s).hostname; return h === final.hostname || h.endsWith('.' + final.hostname.replace(/^www\./, '')) } catch { return false } })
    .slice(0, bundles)
  const js = await Promise.all(srcs.map((s) => get(s, { timeout: 5000, max: 1_500_000 }).then((x) => (x.ok ? x.text : '')).catch(() => '')))
  const codeText = inlineScripts(html) + '\n' + js.join('\n')
  return { ok: true, url: u.href, final: final.href, host: final.hostname, title, text, docsText, codeText, links, pages, bundles: js.filter(Boolean).length }
}

// ---------- chain ----------
const KNOWN = new Set([
  '11111111111111111111111111111111', 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', TOKEN22, 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
  'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo', META_PID, '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
  'pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA', 'pfeeUxB6jkeY1Hxd7CsFCAjcbHA9rWtchMGdZ6VojVZ', 'LanMV9sAd7wArD4vJFi2qDdfnVhFxYSUg6eADduJ3uj',
  '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8', 'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C', 'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK',
  'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4', 'ComputeBudget111111111111111111111111111111', 'SysvarRent111111111111111111111111111111111',
  'SysvarC1ock11111111111111111111111111111111', 'So11111111111111111111111111111111111111112', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', 'BPFLoaderUpgradeab1e11111111111111111111111', 'BPFLoader2111111111111111111111111111111111',
  'Stake11111111111111111111111111111111111111', 'Vote111111111111111111111111111111111111111', 'AddressLookupTab1e1111111111111111111111111',
  'dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN', 'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo', 'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc',
  'Eo7WjKq67rjJQSZxS6z3YkapzY3eMj6Xy8X5EQVn5UaB', 'cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG', 'Sysvar1nstructions1111111111111111111111111',
  'dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH', 'PhoeNiXZ8ByJGLkxNfZRnkUfjvmuYqLR89jjFHGqdXY', 'opnb2LAfJYbRMAHHvqjCwQxanZn7ReEHp1k81EohpZb',
  'srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX', '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM', 'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc',
  'SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf', 'SMPLecH534NA9acpos4G6x7uf3LWbCAwZQE9e8ZekMu', 'compr6CUsB5m2jS4Y3831ztGSTnDpnKJTKS95d64XVq',
  'SySTEM1eSU2p4BGQfQpimFEWWSC1XDFeun3Nqzz3rT7', 'cmtDvXumGCrqC1Age74AVPhSRVXJMd8PJS91L8KbNCK', 'noopb9bkMVfRPU8AsbpTUg8AQkHtKwMYZiFUjNRtMmV',
  'BGUMAp9Gq7iTEuizy4pqaxsTyUCBK68MDfK752saRPUY', 'CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d', 'TSWAPaqyCSx2KABk68Shruf4rp7CxcNi8hAsbdwmHbN',
])

export function addresses(texts, exclude = []) {
  const ex = new Set(exclude)
  const out = []
  for (const t of texts) {
    const re = /(?<![1-9A-HJ-NP-Za-km-z])[1-9A-HJ-NP-Za-km-z]{32,44}(?![1-9A-HJ-NP-Za-km-z])/g
    let m
    while ((m = re.exec(t || '')) && out.length < 60) {
      const a = m[0]
      if (ex.has(a) || KNOWN.has(a) || out.includes(a)) continue
      if (!/[a-z]/.test(a) || !/[A-Z]/.test(a) || !/\d/.test(a)) continue
      if (isAddress(a)) out.push(a)
    }
  }
  return out
}

export async function programs(addrs) {
  const found = []
  for (let i = 0; i < addrs.length && i < 60; i += 30) {
    const chunk = addrs.slice(i, i + 30)
    try {
      const r = await rpc('getMultipleAccounts', [chunk, { encoding: 'base64', dataSlice: { offset: 0, length: 0 } }])
      ;(r?.value || []).forEach((v, j) => { if (v && v.executable) found.push(chunk[j]) })
    } catch {}
  }
  return found
}

// BNB Chain: contracts every site names (stablecoins, routers, launchpads) don't count as the project's own.
const EVM_KNOWN = new Set([
  '0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c', '0x55d398326f99059ff775485246999027b3197955', '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d',
  '0xe9e7cea3dedca5984780bafc599bd69add087d56', '0x10ed43c718714eb63d5aa57b78b54704e256024e', '0xca143ce32fe78f1f7019d7d551a6402fc5350c73',
  '0x13f4ea83d0bd40e75c8222255bc855a974568dd4', '0x1a0a18ac4becddbd6389559687d1a73d8927e416', '0x5c952063c7fc8610ffdb798152d69f0b9550762b',
  '0xe2ce6ab80874fa9fa2aae65d277dd6b8e65c9de0', '0x5418f7e8ff90354db0ecd48c8b710219244eb3c5', '0x000000000000000000000000000000000000dead',
  '0x0000000000000000000000000000000000000000', '0x2170ed0880ac9a755fd29b2688956bd959f933f8', '0x7130d2a12b9bcbfae4f2634d864a1ee1ce3ead9c',
  '0x0e09fabb73bd3ade0a17ecc321fd13a19e81ce82', '0xca11bde05977b3631167028862be2a173976ca11', '0x000000000022d473030f116ddee9f6b43ac78ba3',
])
export function evmAddresses(texts, exclude = []) {
  const ex = new Set(exclude.map((x) => String(x).toLowerCase()))
  const out = []
  for (const t of texts) {
    const re = /(?<![0-9a-zA-Z])0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/g
    let m
    while ((m = re.exec(t || '')) && out.length < 40) {
      const a = m[0].toLowerCase()
      if (ex.has(a) || EVM_KNOWN.has(a) || out.includes(a)) continue
      out.push(a)
    }
  }
  return out
}
/** Contracts on BNB Chain that are more than a token: code at the address, and no symbol() answer. */
export async function evmContracts(addrs) {
  if (!addrs.length) return []
  const list = addrs.slice(0, 40)
  let r
  try { r = await evmBatch(list.flatMap((a) => [['eth_getCode', [a, 'latest']], ['eth_call', [{ to: a, data: '0x95d89b41' }, 'latest']]])) } catch { return [] }
  return list.filter((a, i) => typeof r[2 * i] === 'string' && r[2 * i].length > 2 && !abiStr(r[2 * i + 1]))
}

const STD_KEYS = new Set(['name', 'symbol', 'description', 'image', 'showname', 'createdon', 'twitter', 'website', 'telegram', 'discord', 'extensions', 'properties', 'attributes', 'external_url', 'animation_url', 'seller_fee_basis_points', 'collection', 'creators', 'files', 'category', 'tags'])
export function attestation(json) {
  if (!json || typeof json !== 'object') return []
  return Object.keys(json).filter((k) => !STD_KEYS.has(k.toLowerCase()) && /pq|quantum|attest|proof|sig|merkle|root|wots|xmss|dsa|falcon/i.test(k)).slice(0, 3)
}

// ---------- one full read ----------
/** Everything except GitHub (the page reads GitHub itself, so the rate limit is per visitor). */
export async function read({ ca, url }, opts = {}) {
  const out = { ca: ca || null, input: url || null, coin: null, site: null, hasSite: false, hasText: false, scan: null, chain: null, repos: [] }
  let websites = [], socials = [], meta = null, d = null
  const net = ca ? chainOf(ca) : null
  if (ca) {
    const [dr, mr] = await Promise.allSettled([opts.pair ? Promise.resolve(opts.pair) : dex(ca, net), net === 'bsc' ? evmMeta(ca) : metadata(ca)])
    d = dr.status === 'fulfilled' ? dr.value : null
    meta = mr.status === 'fulfilled' ? mr.value : null
    const j = (meta && meta.json) || {}
    websites = [...(d?.websites || []), j.website, j.external_url].filter((x) => typeof x === 'string' && x)
    socials = [...(d?.socials || []), j.twitter, j.telegram].filter((x) => typeof x === 'string' && x)
    out.coin = {
      chain: net,
      mint: ca,
      name: d?.name || meta?.name || j.name || null,
      symbol: d?.symbol || meta?.symbol || j.symbol || null,
      image: d?.image || (typeof j.image === 'string' ? j.image : null),
      mcap: d?.mcap ?? null, vol: d?.vol ?? null, liq: d?.liq ?? null, change: d?.change ?? null,
      created: d?.created ?? null, dex: d?.dex || null, pairUrl: d?.url || null,
      onChain: !!meta?.exists, isMint: !!meta?.isMint, program: meta?.program || null,
      mintAuthority: meta?.mintAuthority ?? null, websites, socials,
      description: typeof j.description === 'string' ? j.description.slice(0, 400) : '',
    }
  }
  const siteUrl = url || pickSite(websites)
  const site = siteUrl ? await readSite(siteUrl, opts.site) : null
  out.hasSite = !!siteUrl
  const descScan = scanText(out.coin?.description || '')
  let siteScan = null, codeScan = null
  if (site && site.ok) {
    const visible = site.text + ' ' + site.docsText
    siteScan = scanText(visible)
    // Single-page sites: the words live in the JS. Count hype there only if the page itself is nearly empty.
    codeScan = scanText(site.codeText, { buzz: visible.length < 600 })
    out.hasText = visible.length > 80 || site.codeText.length > 2000
  }
  out.hasText = out.hasText || (out.coin?.description || '').length > 40
  out.scan = mergeScans(siteScan, codeScan, descScan)
  out.site = site ? { ok: site.ok, url: site.url, final: site.final, host: site.host, title: site.title, pages: site.pages, bundles: site.bundles, error: site.error, chars: site.ok ? site.text.length + site.docsText.length : 0 } : null

  // GitHub links: what the coin and the site link to first. Links inside the JS bundles are mostly libraries,
  // so those only count when the owner or repo name shares a word with the site, the coin's name or ticker.
  const linkBag = [...websites, ...socials, out.coin?.description || '', ...(site?.links || []), site?.ok ? site.text + ' ' + site.docsText : '']
  if (meta?.json) linkBag.push(JSON.stringify(meta.json).slice(0, 20000))
  const ghInput = url && /^https?:\/\/(www\.)?github\.com\//i.test(url)
  const words = [site?.host?.replace(/^www\./, '').split('.')[0], out.coin?.symbol, ...(out.coin?.name || '').split(/\s+/)]
    .filter((w) => w && w.length >= 3).map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, '')).filter((w) => w.length >= 3 && !/^(the|coin|token|quantum|post|resistant|proof|solana|sol|bnb|bsc|chain)$/.test(w))
  const fromCode = site?.ok ? repoLinks(site.codeText.slice(0, 3_000_000)).filter((l) => words.some((w) => (l.owner + ' ' + (l.repo || '')).toLowerCase().includes(w))) : []
  const seen = new Set()
  out.repos = (ghInput ? repoLinks([url]) : [...repoLinks(linkBag), ...fromCode]).filter((l) => { const k = (l.owner + '/' + (l.repo || '')).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true }).slice(0, 4)
  // Does the site mention this coin at all? A meme can link a real project's site.
  // EVM addresses are case-insensitive (sites mix checksum and lower case).
  const needle = net === 'bsc' ? (ca || '').toLowerCase() : ca
  out.siteLinked = ca && site && site.ok ? [site.final, site.url, site.text, site.docsText, site.codeText, ...(site.links || [])].some((t) => (net === 'bsc' ? (t || '').toLowerCase() : t || '').includes(needle)) : null

  // Only addresses a human can read on the site or its docs. JS bundles are full of other apps' program IDs.
  // A Solana coin is checked on Solana, a BNB coin on BNB Chain, a bare site or repo on both.
  const visibleTexts = [site?.text, site?.docsText]
  const solAddrs = site?.ok && !ghInput && net !== 'bsc' ? addresses(visibleTexts, [ca].filter(Boolean)) : []
  const evmAddrs = site?.ok && !ghInput && net !== 'solana' ? evmAddresses(visibleTexts, [ca].filter(Boolean)) : []
  const [solFound, evmFound] = await Promise.all([programs(solAddrs), evmContracts(evmAddrs)])
  const found = solFound.length ? solFound : evmFound
  out.chain = { net: solFound.length ? 'solana' : evmFound.length ? 'bsc' : net, programs: found, attestation: attestation(meta?.json), claims: out.scan.chainClaims, scanned: solAddrs.length + evmAddrs.length }
  return out
}

// ---------- GitHub from the server (only the daily scan uses this) ----------
export function serverGh() {
  const headers = { accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' }
  if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  return {
    async json(path) {
      try {
        const r = await get('https://api.github.com' + path, { timeout: 6000, max: 3_000_000, accept: headers.accept, headers })
        let data = null
        try { data = JSON.parse(r.text) } catch {}
        return { status: r.status, data, link: r.headers.get('link') || '' }
      } catch { return { status: 0 } }
    },
    async raw(u) {
      const r = await get(u, { timeout: 5000, max: 400_000 })
      return r.ok ? r.text : null
    },
  }
}

export async function full(args, opts = {}) {
  const r = await read(args, opts)
  const code = r.repos.length ? await codeCheck(r.repos, serverGh()) : { found: false }
  return { ...r, code, result: verdict({ hasSite: r.hasSite, hasText: r.hasText, scan: r.scan, code, chain: r.chain, siteLinked: r.siteLinked }) }
}

export async function pool(items, n, fn) {
  const out = new Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++
      try { out[k] = await fn(items[k], k) } catch (e) { out[k] = { error: String(e && e.message || e) } }
    }
  }))
  return out
}
