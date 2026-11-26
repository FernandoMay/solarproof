# packages/evidence

Shared evidence utilities specification.

## Required API shape
```ts
interface EvidenceDigest {
  algorithm: "sha256";
  hex: string;
  bytes: Uint8Array;
}

async function hashFileBytes(fileBytes: Uint8Array): Promise<EvidenceDigest>;

interface VerifyResult {
  status: "MATCH" | "MISMATCH" | "UNAVAILABLE" | "INVALID_METADATA" | "NOT_COMMITTED";
  expectedDigest?: string;
  actualDigest?: string;
  integrityOnly: true;
}
```

Hash exact bytes. Do not normalize or transform file contents before hashing. Verification proves integrity against the recorded commitment, not factual accuracy.
