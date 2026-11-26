# Canonical Data Model

## Project
```ts
type ProjectStatus = "draft" | "active" | "paused" | "archived";
type DataConfidence = "creator_declared" | "document_supported" | "independently_attested" | "unknown";

interface SolarProject {
  publicKey: string;
  projectId: string;
  creator: string;
  name: string;
  descriptionUri?: string;
  locationLabel?: string;
  capacityKw?: number;
  energyKwhDeclared?: number;
  status: ProjectStatus;
  createdAt: string;
  updatedAt: string;
  evidenceCount: number;
  network: "devnet" | "mainnet";
}
```

## Evidence record
```ts
type EvidenceStatus = "committed" | "superseded" | "revoked";
type EvidenceType =
  | "installation_report"
  | "generation_report"
  | "maintenance_report"
  | "ownership_document"
  | "other";

interface SolarEvidence {
  publicKey: string;
  project: string;
  evidenceId: string;
  submitter: string;
  sha256Hex: string;
  uri: string;
  mimeType: string;
  sizeBytes: number;
  evidenceType: EvidenceType;
  issuerLabel: string;
  issuedAt?: string;
  committedAt: string;
  version: number;
  supersedes?: string;
  status: EvidenceStatus;
  confidence: "creator_declared" | "document_supported" | "independently_attested";
}
```

## Transaction receipt
```ts
interface TransactionReceipt {
  signature: string;
  cluster: "devnet" | "mainnet";
  submittedAt: string;
  confirmedSlot?: number;
  status: "submitted" | "confirmed" | "finalized" | "failed" | "unknown";
  explorerUrl: string;
}
```

## Display rules

- `undefined` is not `0`.
- Unknown energy / capacity is shown as “Not provided”.
- A file hash match means file integrity against a commitment, not factual validity.
- A creator-submitted document is not an independent attestation.
- Display all timestamps with timezone context.
- Always show network badge and explorer link for on-chain records.
