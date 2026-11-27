// Canonical domain model — mirrors docs/DATA_MODEL.md and programs/solarproof.

export type ProjectStatus = "draft" | "active" | "paused" | "archived";

export type DataConfidence =
  | "creator_declared"
  | "document_supported"
  | "independently_attested"
  | "unknown";

export type EvidenceStatus = "committed" | "superseded" | "revoked";

export type EvidenceType =
  | "installation_report"
  | "generation_report"
  | "maintenance_report"
  | "ownership_document"
  | "other";

export type EvidenceConfidence =
  | "creator_declared"
  | "document_supported"
  | "independently_attested";

export type SolanaCluster = "devnet" | "testnet" | "mainnet" | "localnet";

export interface SolarProject {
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
  network: SolanaCluster;
  // Financial fields (native SOL lamports)
  totalSupply: string;
  minted: string;
  minPurchase: string;
  priceLamports: string;
  salesBalance: string;
  totalRevenue: string;
}

export interface SolarParticipation {
  publicKey: string;
  project: string;
  holder: string;
  tokenBalance: string;
  rewardCheckpoint: string;
  pendingClaim: string;
  totalClaimed: string;
  network: SolanaCluster;
}

export interface SolarEvidence {
  publicKey: string;
  project: string;
  evidenceId: string;
  submitter: string;
  /** lowercase hex SHA-256 of exact source bytes */
  sha256Hex: string;
  uri: string;
  evidenceType: EvidenceType;
  issuerLabel: string;
  issuedAt?: string;
  committedAt: string;
  version: number;
  supersedes?: string;
  status: EvidenceStatus;
  confidence: EvidenceConfidence;
}

export type TransactionStatus =
  | "submitted"
  | "confirmed"
  | "finalized"
  | "failed"
  | "unknown";

export interface TransactionReceipt {
  signature: string;
  cluster: SolanaCluster;
  submittedAt: string;
  confirmedSlot?: number;
  status: TransactionStatus;
  explorerUrl: string;
}
