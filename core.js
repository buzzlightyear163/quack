// QUACK core: the rules. The site (browser) and the api/ functions (Vercel) both import this file,
// so a check on the page and the "checked today" scan always use the same signals.

export const SCHEMES = [
  { id: 'mldsa', label: 'ML-DSA', std: 'FIPS 204', family: 'lattice',
    re: /\bml[-‐ _]?dsa(?:[-‐ _]?(?:44|65|87))?\b|\bcrystals[-‐ ]dilithium\b|\bdilithium[235]?\b/gi },
  { id: 'slhdsa', label: 'SLH-DSA', std: 'FIPS 205', family: 'hash',
    re: /\bslh[-‐ _]?dsa(?:[-‐ _]?(?:sha2|shake)[-‐ _]?(?:128|192|256)[sf])?\b|\bsphincs\+?/gi },
  { id: 'falcon', label: 'Falcon', std: 'FIPS 206', family: 'lattice',
    re: /\bfn[-‐ _]?dsa\b|\bfalcon[-‐ _]?(?:512|1024)\b|\bfalcon(?=[\s-]+(?:signatures?|lattice|ntru|post[-\s]?quantum))/gi },
  { id: 'mlkem', label: 'ML-KEM', std: 'FIPS 203', family: 'lattice',
    re: /\bml[-‐ _]?kem(?:[-‐ _]?(?:512|768|1024))?\b|\bkyber(?:512|768|1024)?\b(?![\s-]+(?:network|swap|dmm|elastic))/gi },
  { id: 'wots', label: 'WOTS', std: 'SP 800-208', family: 'hash',
    re: /\bwots\+?(?![a-z])|\bwinternitz\b/gi },
  { id: 'xmss', label: 'XMSS / LMS', std: 'SP 800-208', family: 'hash',
    re: /\bxmss(?:\^?mt)?\b|\bleighton[-\s]micali\b|\blms\/hss\b|\bhss\/lms\b/gi },
  { id: 'other', label: 'NTRU / McEliece / HQC', std: 'NIST round 4', family: 'other',
    re: /\bntru(?:prime)?\b|\bclassic[-\s]mceliece\b|\bmceliece\b|\bhqc[-‐ _]?(?:128|192|256)\b|\bfrodo[-‐ _]?kem\b/gi },
]

// Parameters and standards: the difference between naming a scheme and actually using one.
const PARAMS = [
  /\bw\s*=\s*(?:4|16|256)\b/gi,
  /\bh\s*=\s*(?:[4-9]|1\d|20)\b/gi,
  /\b(?:ml[-‐ _]?dsa)[-‐ _](?:44|65|87)\b/gi,
  /\bdilithium[235]\b/gi,
  /\b(?:sha2|shake)[-‐ _]?(?:128|192|256)[sf]\b/gi,
  /\bfalcon[-‐ _]?(?:512|1024)\b/gi,
  /\bml[-‐ _]?kem[-‐ _]?(?:512|768|1024)\b/gi,
  /\bkyber(?:512|768|1024)\b/gi,
  /\bfips[\s-]?20[3-6]\b/gi,
  /\bsp\s?800[-‐]208\b/gi,
]

// Libraries that actually implement post-quantum crypto.
const LIBS = [
  ['@noble/post-quantum', /@noble\/post-quantum/gi],
  ['liboqs', /\bliboqs\b|\bopen[-\s]quantum[-\s]safe\b|\boqs[-_](?:python|go|rs|provider|sys)\b/gi],
  ['pqcrypto', /\bpqcrypto(?:[-_]\w+)?\b/gi],
  ['PQClean', /\bpqclean\b/gi],
  ['circl', /cloudflare\/circl/gi],
  ['fips204/205 crates', /\bfips20[45]\b|\bml-dsa\s*=|\bslh-dsa\s*=/gi],
  ['pqc_kyber', /\bpqc_kyber\b|\bpqc_dilithium\b/gi],
  ['BouncyCastle PQC', /bouncycastle[\w./]*pqc/gi],
]

// Hash-based / lattice-based in general: a real idea, but not a scheme on its own.
const GENERAL = /\bhash[-\s]based\s+(?:signatures?|one[-\s]time|crypto\w*)\b|\blattice[-\s]based\b|\bmerkle\s+signatures?\b|\bone[-\s]time\s+signatures?\b/gi

// Words that sound like quantum tech but say nothing on their own.
export const BUZZ = [
  ['quantum encoded', 'quantum[- ]encoded'], ['quantum-proof', 'quantum[- ]proof'], ['quantum-powered', 'quantum[- ]powered'],
  ['quantum secure', 'quantum[- ]secur(?:e|ed|ity)'], ['quantum-safe', 'quantum[- ]safe'], ['quantum shield', 'quantum[- ]shield(?:ed)?'],
  ['quantum-grade', 'quantum[- ]grade'], ['quantum engine', 'quantum[- ]engine'], ['quantum AI', 'quantum[- ]ai'],
  ['quantum algorithm', 'quantum[- ]algorithms?'], ['quantum entangled', 'quantum[- ]entangle\\w*'], ['quantum-native', 'quantum[- ]native'],
  ['quantum-ready', 'quantum[- ]ready'], ['quantum-resistant', 'quantum[- ]resistant'], ['quantum armored', 'quantum[- ]armou?red'],
  ['quantum encrypted', 'quantum[- ]encrypt(?:ed|ion)'], ['quantum verified', 'quantum[- ]verified'], ['quantum technology', 'quantum[- ]tech(?:nology)?'],
  ['quantum layer', 'quantum[- ]layer'], ['quantum vault', 'quantum[- ]vault'], ['unhackable', 'unhackable'], ['unbreakable', 'unbreakable'],
  ['military-grade', 'military[- ]grade'], ['future-proof', 'future[- ]proof'], ['next-gen quantum', 'next[- ]gen(?:eration)? quantum'],
  ['Q-day proof', 'q[- ]day[- ]proof'], ['powered by quantum', 'powered by quantum'],
].map(([term, src]) => ({ term, re: new RegExp('\\b' + src + '\\b', 'gi') }))

const CHAIN_CLAIM = /\bon[-\s]?chain\s+(?:verif\w*|anchor\w*|attest\w*|proofs?|registry|program)\b|\banchored\s+on[-\s]?chain\b|\bsolana\s+memo\b|\bverify\s+on[-\s]?chain\b/gi

const CAP = 6 // per term per source, so a minified bundle can't flood the counts

function snip(text, i, len) {
  const a = Math.max(0, i - 20), b = Math.min(text.length, i + len + 70)
  return (a > 0 ? '…' : '') + text.slice(a, b).replace(/\s+/g, ' ').trim() + (b < text.length ? '…' : '')
}

function norm(m, s) {
  const t = m.replace(/[‐ _]/g, '-').toUpperCase()
  if (s.id === 'wots') return /WINTERNITZ/.test(t) ? 'Winternitz' : t.replace('WOTS+', 'WOTS+')
  if (s.id === 'xmss') return /LEIGHTON/.test(t) ? 'LMS' : t.replace('^', '')
  if (s.id === 'falcon') return /FN/.test(t) ? 'FN-DSA' : /\d/.test(t) ? t.replace(/^FALCON-?/, 'Falcon-') : 'Falcon'
  if (s.id === 'mldsa' && /DILITHIUM/.test(t)) return t.replace('CRYSTALS-', '').replace('DILITHIUM', 'Dilithium')
  if (s.id === 'mlkem' && /KYBER/.test(t)) return t.replace('KYBER', 'Kyber')
  if (s.id === 'slhdsa') return /SPHINCS/.test(t) ? 'SPHINCS+' : t.replace(/(\d)([SF])$/, (_, d, x) => d + x.toLowerCase())
  if (s.id === 'other') return /MCELIECE/.test(t) ? 'McEliece' : /FRODO/.test(t) ? 'FrodoKEM' : t
  return t
}

/** Scan a block of text. opts.buzz=false skips the hype words (used for code). */
export function scanText(text, opts = {}) {
  const out = emptyScan()
  if (!text) return out
  const t = String(text).slice(0, 4_000_000)
  for (const s of SCHEMES) {
    s.re.lastIndex = 0
    let m, n = 0
    while ((m = s.re.exec(t)) && n < CAP) {
      n++
      const e = (out.schemes[s.id] ||= { n: 0, forms: [], snip: '' })
      e.n++
      const f = norm(m[0], s)
      if (!e.forms.includes(f) && e.forms.length < 3) e.forms.push(f)
      if (!e.snip && opts.snips !== false) e.snip = snip(t, m.index, m[0].length)
    }
  }
  for (const re of PARAMS) {
    re.lastIndex = 0
    let m, n = 0
    while ((m = re.exec(t)) && n < CAP) {
      n++
      out.params++
      const f = m[0].replace(/\s*=\s*/, '=').replace(/\s+/g, ' ').replace(/[‐_]/g, '-')
      const k = f.toLowerCase()
      if (!out.paramList.some((p) => p.toLowerCase() === k) && out.paramList.length < 10) out.paramList.push(f)
    }
  }
  for (const [name, re] of LIBS) {
    re.lastIndex = 0
    const c = Math.min(CAP, (t.match(re) || []).length)
    if (c) out.libs[name] = (out.libs[name] || 0) + c
  }
  GENERAL.lastIndex = 0
  out.general = Math.min(CAP, (t.match(GENERAL) || []).length)
  CHAIN_CLAIM.lastIndex = 0
  out.chainClaims = Math.min(CAP, (t.match(CHAIN_CLAIM) || []).length)
  if (opts.buzz !== false) {
    for (const b of BUZZ) {
      b.re.lastIndex = 0
      let m, n = 0
      while ((m = b.re.exec(t)) && n < CAP) {
        n++
        const e = (out.buzz[b.term] ||= { n: 0, snip: '' })
        e.n++
        if (!e.snip && opts.snips !== false) e.snip = snip(t, m.index, m[0].length)
      }
    }
  }
  return out
}

export function emptyScan() {
  return { schemes: {}, params: 0, paramList: [], libs: {}, general: 0, chainClaims: 0, buzz: {} }
}

export function mergeScans(...scans) {
  const out = emptyScan()
  for (const s of scans) {
    if (!s) continue
    for (const [id, e] of Object.entries(s.schemes || {})) {
      const o = (out.schemes[id] ||= { n: 0, forms: [], snip: '' })
      o.n += e.n
      for (const f of e.forms || []) if (!o.forms.includes(f) && o.forms.length < 3) o.forms.push(f)
      if (!o.snip && e.snip) o.snip = e.snip
    }
    out.params += s.params || 0
    for (const p of s.paramList || []) if (!out.paramList.some((q) => q.toLowerCase() === p.toLowerCase()) && out.paramList.length < 10) out.paramList.push(p)
    for (const [k, v] of Object.entries(s.libs || {})) out.libs[k] = (out.libs[k] || 0) + v
    out.general += s.general || 0
    out.chainClaims += s.chainClaims || 0
    for (const [k, e] of Object.entries(s.buzz || {})) {
      const o = (out.buzz[k] ||= { n: 0, snip: '' })
      o.n += e.n
      if (!o.snip && e.snip) o.snip = e.snip
    }
  }
  return out
}

export const hypeCount = (s) => Object.values(s.buzz).reduce((a, e) => a + e.n, 0)
export const specificsCount = (s) =>
  Object.values(s.schemes).reduce((a, e) => a + e.n, 0) + s.params + Object.values(s.libs).reduce((a, v) => a + v, 0)

// ---------- GitHub ----------

const GH_SKIP = new Set(['solana-labs', 'solana-foundation', 'anza-xyz', 'metaplex-foundation', 'coral-xyz', 'raydium-io',
  'jup-ag', 'pump-fun', 'pumpfun', 'vercel', 'facebook', 'nextjs', 'sponsors', 'features', 'orgs', 'about', 'pricing',
  'login', 'signup', 'topics', 'collections', 'marketplace', 'apps', 'settings', 'notifications', 'explore', 'site',
  'open-quantum-safe', 'paulmillr', 'pq-crystals', 'sphincs', 'xmss', 'microsoft', 'google', 'cloudflare', 'nist', 'github',
  'reown-com', 'walletconnect', 'wagmi-dev', 'wevm', 'rainbow-me', 'solana-developers', 'solana-mobile', 'phantom', 'project-serum',
  'reactjs', 'react', 'mui', 'tailwindlabs', 'shadcn', 'shadcn-ui', 'radix-ui', 'pmndrs', 'mrdoob', 'greensock', 'framer', 'motiondivision',
  'lodash', 'axios', 'sindresorhus', 'feross', 'ethers-io', 'chainsafe', 'bitcoinjs', 'zloirock', 'babel', 'webpack', 'vitejs', 'rollup',
  'emotion-js', 'styled-components', 'tanstack', 'vuejs', 'sveltejs', 'angular', 'jquery', 'twbs', 'fortawesome', 'lucide-icons', 'floating-ui',
  'popperjs', 'swiper', 'nolimits4web', 'juliangarnier', 'chartjs', 'tradingview', 'd3', 'uuidjs', 'ai', 'openai', 'anthropics', 'getsentry',
  'posthog', 'segmentio', 'stripe', 'supabase', 'firebase', 'apollographql', 'graphql', 'socketio', 'mapbox', 'leaflet', 'highlightjs',
  'prismjs', 'markedjs', 'remarkjs', 'unifiedjs', 'jestjs', 'facebookincubator', 'jsdom', 'nodejs', 'npm', 'yarnpkg', 'pnpm', 'denoland',
  'openzeppelin', 'web3', 'uniswap', 'pancakeswap', 'bnb-chain', 'binance-chain', 'bnb48club', 'ethereum', 'foundry-rs', 'nomicfoundation',
  'metamask', 'trustwallet', 'smartcontractkit', 'safe-global', 'four-meme', 'flap-sh',
  'oven-sh', 'evanw', 'swc-project', 'gatsbyjs', 'withastro', 'remix-run', 'nuxt', 'privy-io', 'dynamic-labs', 'coinbase', 'metamask',
  'magiclabs', 'web3auth', 'helius-labs', 'triton-one', 'jito-labs', 'jito-foundation', 'orca-so', 'meteoraag', 'drift-labs', 'pyth-network',
  'switchboard-xyz', 'wormhole-foundation', 'certusone', 'lifinance', 'uniswap', 'dexscreener', 'birdeye-so'])

/** Pull GitHub owners/repos out of a list of URLs or a block of text. */
export function repoLinks(input) {
  const s = Array.isArray(input) ? input.join(' ') : String(input || '')
  // owner must end at a slash, a quote, whitespace or the end, so github.com/manifest.json is not an owner
  const re = /github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))(?:\/([A-Za-z0-9._-]{1,100}))?(?=[\/\s"'`?#)\]<>,;|\\]|$)/g
  const seen = new Map()
  let m
  while ((m = re.exec(s))) {
    const owner = m[1]
    if (GH_SKIP.has(owner.toLowerCase())) continue
    let repo = m[2] ? m[2].replace(/\.git$/, '') : null
    if (repo && /^(?:\.+|issues|pulls|stars|followers|following|repositories|tab=.*)$/i.test(repo)) repo = null
    const key = (owner + '/' + (repo || '')).toLowerCase()
    const okey = owner.toLowerCase() + '/'
    if (repo && seen.has(okey)) seen.delete(okey)
    if (!repo && [...seen.keys()].some((k) => k.startsWith(okey))) continue
    if (!seen.has(key)) seen.set(key, { owner, repo })
  }
  return [...seen.values()].slice(0, 4)
}

const PQPATH = /(wots|xmss|sphincs|slh[-_]?dsa|dilithium|ml[-_]?dsa|falcon|kyber|ml[-_]?kem|post[-_]?quantum|(?:^|[\/_-])pqc?(?:[\/_.-]|$)|lattice|winternitz|hash[-_]?sig|merkle)/i
const CODE_EXT = /\.(?:ts|tsx|js|jsx|mjs|rs|go|py|c|h|cc|cpp|hpp|sol|move|java|kt|swift|zig)$/i
const MANIFEST = /(?:^|\/)(?:package\.json|cargo\.toml|go\.mod|requirements\.txt|pyproject\.toml)$/i
const SKIPDIR = /(?:^|\/)(?:node_modules|vendor|dist|build|\.next|target|out|coverage|public)\//i

/**
 * Read a project's GitHub. gh.json(path) → {status, data, link}, gh.raw(url) → text|null.
 * Returns {found:false} | {error:'rate'} | the repo with what's in its code.
 */
export async function codeCheck(links, gh) {
  if (!links || !links.length) return { found: false }
  for (const l of links.slice(0, 3)) {
    let full = l.repo ? `${l.owner}/${l.repo}` : null
    if (!full) {
      const r = await gh.json(`/users/${l.owner}/repos?sort=pushed&per_page=12`)
      if (r.status === 403 || r.status === 429) return { error: 'rate' }
      if (r.status !== 200 || !Array.isArray(r.data) || !r.data.length) continue
      const own = r.data.filter((x) => !x.fork)
      // The most recently pushed repo wins; a PQ-sounding name only breaks near-ties (3 days).
      const pick = (own.length ? own : r.data).slice().sort((a, b) => {
        const s = (x) => (PQPATH.test(x.name) || /quantum|post-quantum/i.test(x.description || '') ? 3 * 864e5 : 0) + Date.parse(x.pushed_at || 0)
        return s(b) - s(a)
      })[0]
      full = pick.full_name
    }
    const info = await gh.json(`/repos/${full}`)
    if (info.status === 403 || info.status === 429) return { error: 'rate' }
    if (info.status !== 200 || !info.data) continue
    const d = info.data
    full = d.full_name
    const branch = d.default_branch || 'main'
    const [commitsR, treeR] = await Promise.all([
      gh.json(`/repos/${full}/commits?per_page=1&sha=${encodeURIComponent(branch)}`),
      gh.json(`/repos/${full}/git/trees/${encodeURIComponent(branch)}?recursive=1`),
    ])
    let commits = null
    if (commitsR.status === 200) {
      const m = /[?&]page=(\d+)>;\s*rel="last"/.exec(commitsR.link || '')
      commits = m ? Number(m[1]) : Array.isArray(commitsR.data) ? commitsR.data.length : null
    } else if (commitsR.status === 409) commits = 0
    const tree = treeR.status === 200 && treeR.data && Array.isArray(treeR.data.tree) ? treeR.data.tree.filter((t) => t.type === 'blob') : []
    const paths = tree.map((t) => t.path).filter((p) => !SKIPDIR.test(p + '/') && !SKIPDIR.test(p))
    const pqFiles = paths.filter((p) => CODE_EXT.test(p) && PQPATH.test(p))
    const manifests = paths.filter((p) => MANIFEST.test(p) && p.split('/').length <= 3).slice(0, 3)
    const readme = paths.find((p) => /^readme(?:\.md|\.txt)?$/i.test(p))
    const bySize = (a, b) => (tree.find((t) => t.path === b)?.size || 0) - (tree.find((t) => t.path === a)?.size || 0)
    let codeFiles = pqFiles.slice().sort(bySize).slice(0, 6)
    if (!codeFiles.length) {
      // No file named after a scheme: read the biggest source files instead.
      codeFiles = paths.filter((p) => CODE_EXT.test(p) && !/\.(?:d\.ts|min\.js)$/.test(p) && !/(?:^|\/)(?:test|tests|__tests__|examples?)\//i.test(p)).sort(bySize).slice(0, 4)
    }
    const rawUrl = (p) => `https://raw.githubusercontent.com/${full}/${encodeURIComponent(branch)}/${p.split('/').map(encodeURIComponent).join('/')}`
    const [codeTexts, manTexts, readmeText] = await Promise.all([
      Promise.all(codeFiles.map((p) => gh.raw(rawUrl(p)).catch(() => null))),
      Promise.all(manifests.map((p) => gh.raw(rawUrl(p)).catch(() => null))),
      readme ? gh.raw(rawUrl(readme)).catch(() => null) : null,
    ])
    const codeScan = mergeScans(
      ...codeTexts.map((t) => scanText(t, { buzz: false, snips: false })),
      ...manTexts.map((t) => scanText(t, { buzz: false, snips: false })),
    )
    const readmeScan = scanText(readmeText, { snips: false })
    const ageDays = d.pushed_at ? Math.max(0, (Date.now() - Date.parse(d.pushed_at)) / 864e5) : null
    return {
      found: true,
      repo: full,
      url: d.html_url,
      lang: d.language || null,
      pushedAt: d.pushed_at,
      createdAt: d.created_at,
      ageDays,
      commits,
      files: tree.length,
      stars: d.stargazers_count || 0,
      fork: !!d.fork,
      archived: !!d.archived,
      truncated: !!(treeR.data && treeR.data.truncated),
      pathHits: pqFiles.length,
      read: codeFiles.length + manifests.length,
      code: { schemes: Object.fromEntries(Object.entries(codeScan.schemes).map(([k, v]) => [k, v.n])), libs: Object.keys(codeScan.libs), params: codeScan.params },
      readme: { schemes: Object.fromEntries(Object.entries(readmeScan.schemes).map(([k, v]) => [k, v.n])) },
    }
  }
  return { found: false, tried: links.map((l) => l.owner + (l.repo ? '/' + l.repo : '')) }
}

// ---------- the verdict ----------

export const WEIGHTS = { schemes: 30, code: 20, inCode: 25, chain: 15, buzz: 10 }
const VAL = { ok: 0, mid: 0.5, bad: 1, na: 0.6, wait: 0.6 }
const label = (id) => SCHEMES.find((s) => s.id === id)?.label || id

export function ago(days) {
  if (days == null) return '?'
  if (days < 1 / 24) return 'just now'
  if (days < 1) return Math.round(days * 24) + ' h ago'
  if (days < 60) return Math.round(days) + ' d ago'
  if (days < 730) return Math.round(days / 30) + ' mo ago'
  return Math.round(days / 365) + ' y ago'
}

/**
 * Everything QUACK found → five signals, a verdict and the Quack score (an estimate).
 * input: { hasSite, hasText, scan, code, chain:{programs[], attestation[], claims} }
 */
export function verdict(input) {
  const scan = input.scan || emptyScan()
  const code = input.code || { found: false }
  const chain = input.chain || { programs: [], attestation: [], claims: 0 }
  const where = NET[chain.net] || 'the chain'
  const ids = Object.keys(scan.schemes)
  const real = ids.length
  const hype = hypeCount(scan)
  const spec = specificsCount(scan)
  const sig = {}

  // 01 schemes named
  const chips = []
  for (const id of ids) if (scan.schemes[id].forms[0]) chips.push(scan.schemes[id].forms[0])
  for (const p of scan.paramList) if (chips.length < 7 && /=/.test(p)) chips.push(p)
  if (!input.hasText) sig.schemes = { s: 'bad', tag: input.hasSite ? 'nothing to read' : 'no site', v: input.hasSite ? 'The site gave QUACK no text to read.' : 'No site linked from the coin.', chips: [] }
  else if (real >= 2 || (real >= 1 && scan.params >= 1)) sig.schemes = { s: 'ok', tag: `${real} real`, chips }
  else if (real === 1) sig.schemes = { s: 'mid', tag: 'no parameters', chips }
  else if (scan.general) sig.schemes = { s: 'mid', tag: 'general only', v: '“Hash-based” or “lattice-based”, but no named scheme.', chips: [] }
  else sig.schemes = { s: 'bad', tag: 'none named', v: 'No ML-DSA, SLH-DSA, Falcon, WOTS or XMSS anywhere on the site.', chips: [] }
  sig.schemes.evidence = ids.map((i) => scan.schemes[i].snip).find(Boolean) || ''

  // 02 code
  if (code.error === 'rate') sig.code = { s: 'wait', tag: 'GitHub busy', v: 'GitHub rate limit hit. Run the check again in a minute.' }
  else if (!code.found) sig.code = { s: 'bad', tag: 'no repo', v: code.tried ? `Linked ${code.tried.join(', ')}, but no public repo answered.` : 'No GitHub linked from the coin or its site.' }
  else {
    const fresh = code.ageDays != null && code.ageDays <= 30
    const enough = code.commits == null || code.commits >= 5
    const bits = [code.repo, code.lang, `pushed ${ago(code.ageDays)}`]
    if (code.commits != null) bits.push(`${code.commits} commit${code.commits === 1 ? '' : 's'}`)
    const s = code.fork || code.archived ? 'mid' : fresh && enough ? 'ok' : 'mid'
    sig.code = { s, tag: code.fork ? 'fork' : code.archived ? 'archived' : !fresh ? 'stale' : !enough ? 'few commits' : 'fresh', v: bits.filter(Boolean).join(' · '), url: code.url }
  }

  // 03 the schemes in the code
  if (!code.found) sig.inCode = { s: code.error === 'rate' ? 'wait' : 'bad', tag: code.error === 'rate' ? 'waiting' : 'no code', v: 'Nothing to compare the site against.' }
  else {
    const inc = Object.entries(code.code.schemes)
    const libs = code.code.libs
    const parts = inc.sort((a, b) => b[1] - a[1]).map(([k, n]) => `${label(k).toLowerCase()} ${n}`)
    if (libs.length) parts.push(libs.join(', '))
    if (inc.length || libs.length || code.pathHits >= 2) {
      const matches = ids.some((i) => code.code.schemes[i])
      sig.inCode = { s: 'ok', tag: matches ? 'matches site' : ids.length ? 'other schemes' : 'in code', v: parts.length ? parts.join(' · ') : `${code.pathHits} files named after PQ schemes` }
    } else if (Object.keys(code.readme.schemes).length) {
      sig.inCode = { s: 'mid', tag: 'readme only', v: 'Schemes are in the README, not in the code QUACK read.' }
    } else sig.inCode = { s: 'bad', tag: 'none found', v: `Read ${code.read} file${code.read === 1 ? '' : 's'}: no post-quantum crypto in them.` }
  }

  // 04 on-chain
  if (chain.programs && chain.programs.length) sig.chain = chain.net === 'bsc'
    ? { s: 'ok', tag: 'deployed', v: `Contract ${short(chain.programs[0])} named on the site is deployed on BNB Chain.`, addr: chain.programs[0], net: 'bsc' }
    : { s: 'ok', tag: 'executable', v: `Program ${short(chain.programs[0])} named on the site is live on Solana.`, addr: chain.programs[0], net: 'solana' }
  else if (chain.attestation && chain.attestation.length) sig.chain = { s: 'ok', tag: 'attested', v: `The coin's metadata carries a “${chain.attestation[0]}” field.` }
  else if (scan.chainClaims) sig.chain = { s: 'mid', tag: 'claimed', v: 'The site talks about on-chain verification, but QUACK found no program or proof.' }
  else sig.chain = { s: 'bad', tag: 'site only', v: `No program, contract or proof on ${where} that QUACK could find.` }

  // 05 buzzwords
  const top = Object.entries(scan.buzz).sort((a, b) => b[1].n - a[1].n)[0]
  if (!input.hasText) sig.buzz = { s: 'na', tag: 'no text', v: 'No claims to weigh.' }
  else if (hype <= 1 || spec >= 3 * hype) sig.buzz = { s: 'ok', tag: 'low', v: `${hype} hype phrase${hype === 1 ? '' : 's'} vs ${spec} specifics` }
  else if (spec > 0) sig.buzz = { s: 'mid', tag: 'mixed', v: `${hype} hype phrases vs ${spec} specifics` }
  else sig.buzz = { s: 'bad', tag: 'all hype', v: top ? `“${top[0]}” ×${top[1].n}, and nothing specific behind it` : 'No specifics.', evidence: top ? top[1].snip : '' }

  // verdict
  let v
  if (sig.schemes.s !== 'bad' && sig.inCode.s === 'ok' && sig.code.s !== 'bad' && (sig.schemes.s === 'ok' || sig.chain.s === 'ok')) v = 'REAL'
  else if (sig.schemes.s === 'bad' && sig.inCode.s !== 'ok' && sig.chain.s !== 'ok') v = 'QUACKERY'
  else v = 'PARTIAL'
  // A coin can link someone else's site. If the tech checks out but the site never mentions this CA, it caps at PARTIAL.
  const borrowed = input.siteLinked === false && v !== 'QUACKERY' && sig.schemes.s !== 'bad'
  if (borrowed && v === 'REAL') v = 'PARTIAL'

  // Quack score: a weighting of the five signals, placed inside the verdict's band. An estimate.
  let raw = 0
  for (const [k, w] of Object.entries(WEIGHTS)) raw += w * VAL[sig[k].s]
  const band = v === 'REAL' ? [2, 32] : v === 'PARTIAL' ? [34, 65] : [67, 99]
  const score = Math.round(band[0] + (raw / 100) * (band[1] - band[0]))
  const clear = Object.values(sig).filter((x) => x.s === 'ok').length

  const head = borrowed ? 'Real tech on the site, but the site never mentions this CA. It may belong to another project.' : headline(v, sig, input, top, where)
  return { verdict: v, score, clear, signals: sig, headline: head, borrowed, hype, spec }
}

const NET = { solana: 'Solana', bsc: 'BNB Chain' }

function headline(v, sig, input, top, where = 'the chain') {
  if (v === 'REAL') return 'Names real schemes, ships code that uses them' + (sig.chain.s === 'ok' ? `, and points to something live on ${where}.` : '.')
  if (v === 'QUACKERY') {
    if (!input.hasSite) return 'Quantum in the name. No site, no scheme, no code that QUACK could find.'
    if (top && sig.buzz.s === 'bad') return `Says “${top[0]}”, names no scheme, and ${sig.code.s === 'bad' ? 'links no code.' : 'its code has no post-quantum crypto in it.'}`
    return 'Names no post-quantum scheme and links no code that uses one.'
  }
  const named = sig.schemes.s !== 'bad'
  if (named && sig.code.s === 'bad') return 'Names real schemes, but links no code QUACK could find.'
  if (named && sig.inCode.s === 'mid') return 'Names real schemes. They show up in the README, not in the code.'
  if (named && sig.inCode.s === 'bad') return 'Names real schemes and has a repo, but the code doesn’t use them.'
  if (!named && sig.inCode.s === 'ok') return 'The code uses post-quantum crypto, but the site never says which.'
  if (!named && sig.chain.s === 'ok') return `Something is live on ${where}, but no scheme is named and no code is linked.`
  if (named && sig.inCode.s === 'ok') return 'Real schemes and code that uses them, but the code looks stale or thin.'
  return 'Some signals hold, some don’t.'
}

export function short(a) {
  return a && a.length > 12 ? a.slice(0, 4) + '…' + a.slice(-4) : a || ''
}
