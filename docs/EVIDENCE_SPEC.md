# Evidence Specification

## 1. Core promise

SolarProof can prove that the exact bytes reviewed match a digest committed on Solana. It cannot, by hashing alone, prove that a document is authentic, that a plant exists, that a sensor is calibrated, or that a generation figure is correct.

## 2. Evidence lifecycle

`DRAFT → UPLOADED → HASHED → COMMITTED → VERIFIED`
Additional states: `SUPERSEDED`, `REVOKED`, `UNAVAILABLE`, `MISMATCH`.

- `UPLOADED`: off-chain storage accepted bytes.
- `HASHED`: client computed SHA-256 over exact bytes.
- `COMMITTED`: on-chain record stores digest and metadata pointer.
- `VERIFIED`: a later client download produced the same digest.
- `SUPERSEDED`: newer version points to prior record.
- `REVOKED`: authorized actor marked record invalid / withdrawn.
- `UNAVAILABLE`: artifact cannot currently be fetched.
- `MISMATCH`: fetched bytes do not match commitment.

## 3. Hashing

- Algorithm: SHA-256.
- Input: exact file bytes, no implicit text normalization.
- Digest encoding: 32-byte array on-chain; lowercase hex for UI.
- If canonical JSON is hashed, define UTF-8 encoding, canonical key order, number formatting, Unicode normalization, and line ending policy. Prefer hashing raw uploaded bytes for MVP.
- Never hash a URL string as a substitute for the document.

## 4. Metadata

Required:
- project public key
- evidence ID / version
- evidence type
- issuer label
- submitter public key
- digest
- URI pointer
- committed timestamp
Optional:
- issued date
- MIME type / file size in off-chain metadata
- supersedes reference
- source methodology and measurement period

## 5. Provenance labels

- Creator-declared: supplied by project creator.
- Document-supported: a document exists and digest matches; authenticity not independently assessed.
- Independently attested: a named / identified third party has signed a scoped attestation. The UI must identify who attested and what exactly was attested.
- Unknown: no provenance sufficient to classify.

## 6. Privacy and retention

- Never place identity documents, signatures, personal addresses, account numbers, API keys, or private contracts on-chain.
- Use access-controlled storage for confidential files.
- Public URI must not contain expiring secrets or credentials.
- Provide revocation / supersession metadata without deleting immutable history.
- Consider that public chain metadata and hashes are persistent and linkable.

## 7. Verification result

The UI must return one of:
- `MATCH`: fetched exact bytes hash to the committed digest.
- `MISMATCH`: digest differs.
- `UNAVAILABLE`: file cannot be retrieved.
- `INVALID_METADATA`: metadata cannot be parsed or violates schema.
- `NOT_COMMITTED`: no matching on-chain evidence record.

A `MATCH` result must include the caveat: “Integrity match only; does not certify factual accuracy.”
