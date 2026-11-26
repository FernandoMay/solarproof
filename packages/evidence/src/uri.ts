// Evidence URI validation — never store credentials on-chain; bound length.

export const MAX_URI_LEN = 200;
const ALLOWED_SCHEMES = new Set(["https", "ipfs"]);

/** Public artifact URI schemes we accept for on-chain metadata. */
export function isValidEvidenceUri(uri: string, maxLen: number = MAX_URI_LEN): boolean {
  if (typeof uri !== "string") return false;
  if (uri.length === 0) return true; // empty allowed
  if (uri.length > maxLen) return false;
  // reject whitespace / control chars
  if (/[\s\u0000-\u001f]/.test(uri)) return false;

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//.exec(uri);
  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    if (!ALLOWED_SCHEMES.has(scheme)) return false;
    const rest = uri.slice(schemeMatch[0].length);
    const authorityEnd = rest.indexOf("/");
    const authority = authorityEnd === -1 ? rest : rest.slice(0, authorityEnd);
    if (authority.includes("@")) return false; // embedded credentials
    if (authority.length === 0 && scheme === "https") return false;
    return true;
  }
  // bare ipfs CID reference
  if (/^ipfs\/[a-zA-Z0-9]+/.test(uri)) return true;
  // plain https without scheme is rejected
  return false;
}

/** Local-only artifacts used in the offline demo are not put on-chain. */
export const DEMO_ARTIFACT_PREFIX = "solarproof-demo://";
