# Security Incident Report — SolarProof

## Incident: API Keys Exposed in Git History and Mobile Bundle

### Date Discovered
2026-11-30

### Severity
P1 — Medium (secrets in git history, build artifacts in repo)

### Affected Credentials

| Credential | Type | Value (redacted) | Location | Severity |
|------------|------|-------------------|----------|----------|
| Firecrawl API Key | SECRET | fc-02ced... | netlify.toml, mobile .env, mobile bundle | High |
| ElevenLabs API Key | SECRET | sk_54d0... | netlify.toml, mobile .env, mobile bundle | High |
| Supabase Anon Key | PUBLISHABLE | sb_publishable_A74... | netlify.toml, mobile .env, mobile bundle | Low (by design) |
| Pollar App Key | PUBLISHABLE | pub_testnet_d53... | mobile .env | Low (by design) |

### Exposure Timeline

1. **Initial commit** (`f8d1bca`): Firecrawl and ElevenLabs keys committed in `netlify.toml` and mobile `.env`
2. **Build artifacts**: `index.android.bundle` tracked in git contained raw API keys
3. **netlify.toml**: Keys present in `[context.production.environment]` section
4. **Mobile bundle**: Keys inlined in React Native bundle

### Remediation Steps

1. **Removed from netlify.toml**: Firecrawl and ElevenLabs keys removed from `[context.production.environment]` ✅
2. **Moved to Netlify Functions**: Created `netlify/functions/firecrawl.ts` and `netlify/functions/elevenlabs.ts` as server-side proxies ✅
3. **Removed from git tracking**: `index.android.bundle` removed from git (`git rm --cached`) ✅
4. **Added to .gitignore**: `index.android.bundle` added to .gitignore ✅
5. **Web app updated**: `firecrawl.ts` and `elevenlabs.ts` now use `/.netlify/functions/*` instead of direct API calls ✅

### Remaining Actions (MANUAL)

1. **Rotate Firecrawl API key**: Go to Firecrawl dashboard → revoke `fc-02ced...` → generate new key → set as `FIRECRAWL_API_KEY` in Netlify dashboard
2. **Rotate ElevenLabs API key**: Go to ElevenLabs dashboard → revoke `sk_54d0...` → generate new key → set as `ELEVENLABS_API_KEY` in Netlify dashboard
3. **Supabase key**: No rotation needed (publishable by design)
4. **Pollar key**: No rotation needed (publishable by design)

### Git History

The secrets remain in Git history (commits `f8d1bca`, `b41b5df`, `f099216`, `75e422a`, `60fd10c`, `12fdea3`). To fully remove:

```bash
# Option 1: Use git-filter-repo (recommended)
git filter-repo --invert-paths --path apps/mobile/android/app/src/main/assets/index.android.bundle
git filter-repo --replace-text <(echo "fc-02ced62846354c4eb1eb581786d8ca7a==>REDACTED")
git filter-repo --replace-text <(echo "sk_54d012b2398c1c352cc20ea2bb63430b9202a702bad55561==>REDACTED")

# Option 2: Use BFG Repo-Cleaner
java -jar bfg.jar --replace-text passwords.txt solarproof.git
```

⚠️ **Warning**: Rewriting git history requires force-push and will break existing clones. Coordinate with all contributors.

### Verification

- [ ] Firecrawl key rotated
- [ ] ElevenLabs key rotated
- [ ] New keys set in Netlify dashboard (not in netlify.toml)
- [ ] Git history cleaned (optional but recommended)
- [ ] No secrets in current codebase (verified: `git grep` returns only .env.example placeholders)
- [ ] No secrets in web bundle (verified: `grep` on dist/ returns nothing)
- [ ] Mobile bundle removed from git tracking (verified: `git ls-files` no longer includes it)

### Classification of Credentials

| Credential | Classification | Justification |
|------------|---------------|---------------|
| Supabase Anon Key (`sb_publishable_...`) | PUBLISHABLE | Designed for client-side use. RLS policies protect data. |
| Pollar App Key (`pub_testnet_...`) | PUBLISHABLE | Designed for client-side use. Publishable by design. |
| Firecrawl API Key (`fc-...`) | SECRET | Full API access. Must be server-side only. |
| ElevenLabs API Key (`sk_...`) | SECRET | Full API access. Must be server-side only. |
| Solana Deployer Keypair | PRIVATE KEY | Never in repo. Stored in ~/.config/solana/id.json. |
| Solana Upgrade Authority | PRIVATE KEY | Never in repo. Stored in ~/.config/solana/id.json. |
