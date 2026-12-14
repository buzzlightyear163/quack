Kategori: 5. Verktyg och checkers
Tagline: Quantum tech, or quantum quackery?
Plattform: pump.fun
CA: HUTquDjDJqe7JuMKF8j5T7GZYjLsJ4aM4ULH2MjPpump   Domän: usequackchecker.fun   X: @UseQuackCheck
Live: https://www.usequackchecker.fun (usequackchecker.fun skickas vidare till www) · reserv: https://quack-two-alpha.vercel.app

# QUACK ($QUACK)

Klistra in en CA från quantum-metan. QUACK läser coinens sajt, dess GitHub och Solana, och ger utslaget
**REAL / PARTIAL / QUACKERY** utifrån fem automatiska signaler. Allt bygger på publik data och ingen plånbok behövs.

## Vad som är riktigt / larp

| Del | Status |
|---|---|
| Coin, metadata och pair (DexScreener `tokens/v1/solana`, publik RPC, Metaplex/Token-2022-metadata, IPFS-JSON) | live |
| Sajten, upp till 3 docs-sidor och sajtens JS läses och söks igenom efter riktiga scheman (ML-DSA, SLH-DSA, Falcon/FN-DSA, ML-KEM, WOTS, XMSS/LMS), parametrar, PQ-bibliotek och buzzwords | live (`api/check.js`) |
| GitHub: repo, senaste push, antal commits, språk, och om schemana finns i koden och beroendena | live (GitHub-API från besökarens webbläsare, med `api/code.js` som reserv) |
| Solana-adresser på sajten kollas on-chain (körbart program?) och PQ-attestering i metadatan | live |
| Checked today + quack line: alla quantum-coins på Solana från de senaste 24 h, kontrollerade med samma regler | live (`api/today.js`, cache 15 min). Om skanningen inte svarar visas en märkt snapshot |
| Utslaget REAL / PARTIAL / QUACKERY | automatiska regler (`core.js`). Nämner sajten aldrig CA:n stannar utslaget på PARTIAL, eftersom memes ofta länkar ett riktigt projekts sajt och GitHub |
| Quack score 0–100 | **estimate**, en viktning (schemes 30, in code 25, code 20, chain 15, buzz 10), märkt "estimate" överallt |
| Delningskort 1200×630 + "Post on X" | live |
| Topplistan "Realest quantum coins" + badge | next (dag 2) |

Utslaget formuleras som automatiska signaler, inte anklagelser, och sajten säger "not financial advice".

## Filer

- `index.html`: hela sajten (CSS och JS inne i filen). `CONFIG` ligger överst i scriptet.
- `core.js`: reglerna. Både sajten och `api/` använder samma fil, så checken och "checked today" räknar likadant.
- `api/check.js`: läser coin, metadata, sajt och chain för en CA eller länk.
- `api/code.js`: GitHub-läsningen från servern, används bara om besökarens GitHub-gräns är slut.
- `api/today.js`: dagens quantum-coins, cachas i 15 minuter.
- `api/_lib.js`: hjälpfunktioner för servern (RPC, PDA, sajtläsare, adresser).
- `fonts/`: Archivo och Martian Mono, lokala.
- `og.jpg`, `fav.png`, `grafik/` (`cfg.json`, `x-kit.md` och `out/a/` med pfp, banner, launch, og, X-profil-preview).

## Fyll i vid launch

Överst i sista `<script>` i `index.html`:

```js
const CONFIG = {
  ca: '',                 // $QUACK mint. Tom visar "posted here and on X at launch".
  x: '',                  // https://x.com/QuackCheck
  site: 'usequackchecker.fun', // skrivs på delningskorten
  dexscreener: '',        // valfritt, annars byggs länken från CA:n
}
```

Köpknapparna går till `https://pump.fun/coin/<ca>`. Avgiftsfördelningen står i `FEES` direkt under (60 % buyback, 25 % driften av labbet, 15 % topplistan och badgen).

Valfritt: lägg en `GITHUB_TOKEN` (en vanlig read-only token) som Environment Variable i Vercel. Då klarar servern
många fler GitHub-läsningar för "checked today". Utan den fungerar allt ändå.

## Deploy

GitHub → Vercel, Framework: **Other**, ingen build command, output = roten. `vercel.json` ger `api/today.js` 60 sekunder.

## Kolla efter deploy

1. Typsnitten: Archivo (rubrikerna) och Martian Mono (små etiketter) laddas från `/fonts/`.
2. X-förhandsvisning: `og.jpg` ska synas när länken klistras in i X.
3. Live-lampan uppe till höger ska säga `live · N checked · tid`. Om den säger `snapshot` svarar inte `/api/today`.
4. `/api/check?ca=B2hcnpjxy68KAmUqZW3ijHfcwmkgkW3i6iEmGZoG5y3x` ska ge sajten pqc.market, scheman och programmet `DNsP…cg9F`.
5. Testa exempelknapparna: $SQL (REAL), $PQC och q-pad (QUACKERY), samt GitHub-länken pqcmarket.
6. "Share card" ska öppna kortet, och "Save PNG" och "Post on X" ska fungera.

not financial advice.
