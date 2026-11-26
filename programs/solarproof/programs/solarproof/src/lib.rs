//! NikoSun SolarProof — Solana / Anchor program.
//!
//! A new Solana implementation informed by the existing NikoSun Stellar prototype.
//! Scope (MVP): solar project registry + verifiable evidence commitments.
//! Financial instructions from the Stellar contract (purchase / revenue / claims /
//! withdraw) are intentionally NOT ported; see docs/PROTOCOL.md §4 and ADR 0001.
//!
//! On-chain records prove *what was committed by which wallet*, not that a
//! physical solar plant exists, that a document is authentic, or that any
//! energy figure is correct.

use anchor_lang::prelude::*;

declare_id!("BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu");

// ---------------------------------------------------------------------------
// Bounds
// ---------------------------------------------------------------------------

pub const PROTOCOL_VERSION: u8 = 1;

pub const CONFIG_SEED: &[u8] = b"config";
pub const PROJECT_SEED: &[u8] = b"project";
pub const EVIDENCE_SEED: &[u8] = b"evidence";

pub const MAX_NAME_LEN: usize = 64;
pub const MAX_URI_LEN: usize = 200;
pub const MAX_LOCATION_LEN: usize = 64;
pub const MAX_ISSUER_LABEL_LEN: usize = 64;

pub const SHA256_LEN: usize = 32;

// ---------------------------------------------------------------------------
// Program
// ---------------------------------------------------------------------------

#[program]
pub mod solarproof {
    use super::*;

    /// One-time protocol configuration. Admin signs. Rejects re-initialization.
    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.admin.key();
        config.paused = false;
        config.version = PROTOCOL_VERSION;
        config.project_count = 0;
        config.bump = ctx.bumps.config;
        emit!(ProtocolInitialized {
            config: config.key(),
            admin: config.admin,
            version: config.version,
        });
        Ok(())
    }

    /// Register a new solar project. Creator signs.
    pub fn create_project(
        ctx: Context<CreateProject>,
        project_id: u64,
        name: String,
        description_uri: String,
        location_label: String,
        capacity_kw: Option<u64>,
    ) -> Result<()> {
        let config = &mut ctx.accounts.config;
        require!(!config.paused, SolarProofError::Paused);
        // project_id must equal the next sequential id; rejects duplicates/arbitrary ids.
        require!(
            project_id == config.project_count,
            SolarProofError::InvalidProjectId
        );
        require!(is_valid_name(&name), SolarProofError::InvalidName);
        require!(
            is_valid_uri_or_empty(&description_uri, MAX_URI_LEN),
            SolarProofError::InvalidUri
        );
        require!(
            location_label.len() <= MAX_LOCATION_LEN,
            SolarProofError::InvalidLocation
        );
        if let Some(kw) = capacity_kw {
            require!(kw > 0, SolarProofError::InvalidCapacity);
        }

        let now = Clock::get()?.unix_timestamp;
        let project = &mut ctx.accounts.project;
        project.project_id = project_id;
        project.creator = ctx.accounts.creator.key();
        project.name = name;
        project.description_uri = description_uri;
        project.location_label = location_label;
        project.capacity_kw = capacity_kw;
        project.energy_kwh_declared = None;
        project.status = ProjectStatus::Active;
        project.created_at = now;
        project.updated_at = now;
        project.evidence_count = 0;
        project.bump = ctx.bumps.project;

        config.project_count = config
            .project_count
            .checked_add(1)
            .ok_or(SolarProofError::Overflow)?;

        emit!(ProjectCreated {
            project: project.key(),
            project_id,
            creator: project.creator,
        });
        Ok(())
    }

    /// Update mutable project fields. Creator or admin signs. Immutable identity preserved.
    pub fn update_project(
        ctx: Context<UpdateProject>,
        name: String,
        description_uri: String,
        location_label: String,
        capacity_kw: Option<u64>,
        energy_kwh_declared: Option<u64>,
        status: ProjectStatus,
    ) -> Result<()> {
        require!(!ctx.accounts.config.paused, SolarProofError::Paused);
        let project = &mut ctx.accounts.project;
        let is_admin = ctx.accounts.authority.key() == ctx.accounts.config.admin;
        require!(
            ctx.accounts.authority.key() == project.creator || is_admin,
            SolarProofError::Unauthorized
        );
        require!(is_valid_name(&name), SolarProofError::InvalidName);
        require!(
            is_valid_uri_or_empty(&description_uri, MAX_URI_LEN),
            SolarProofError::InvalidUri
        );
        require!(
            location_label.len() <= MAX_LOCATION_LEN,
            SolarProofError::InvalidLocation
        );
        if let Some(kw) = capacity_kw {
            require!(kw > 0, SolarProofError::InvalidCapacity);
        }
        // Archived projects cannot be moved back to Active by this instruction path
        // unless caller is admin; keep simple: any caller authorized above may set status.
        project.name = name;
        project.description_uri = description_uri;
        project.location_label = location_label;
        project.capacity_kw = capacity_kw;
        project.energy_kwh_declared = energy_kwh_declared;
        project.status = status;
        project.updated_at = Clock::get()?.unix_timestamp;

        emit!(ProjectUpdated {
            project: project.key(),
            updater: ctx.accounts.authority.key(),
        });
        Ok(())
    }

    /// Commit a SHA-256 evidence digest. Project creator signs.
    /// `sha256` is exactly 32 bytes over exact source bytes; raw documents are never stored on-chain.
    pub fn commit_evidence(
        ctx: Context<CommitEvidence>,
        evidence_id: u64,
        sha256: [u8; SHA256_LEN],
        uri: String,
        evidence_type: EvidenceType,
        issuer_label: String,
        issued_at: Option<i64>,
        version: u32,
    ) -> Result<()> {
        let config = &ctx.accounts.config;
        require!(!config.paused, SolarProofError::Paused);
        let project = &mut ctx.accounts.project;
        require!(
            ctx.accounts.submitter.key() == project.creator,
            SolarProofError::Unauthorized
        );
        require!(
            project.status == ProjectStatus::Active || project.status == ProjectStatus::Draft,
            SolarProofError::ProjectNotMutable
        );
        require!(version >= 1, SolarProofError::InvalidVersion);
        require!(
            sha256 != [0u8; SHA256_LEN],
            SolarProofError::InvalidDigest
        );
        require!(
            is_valid_uri_or_empty(&uri, MAX_URI_LEN),
            SolarProofError::InvalidUri
        );
        require!(
            issuer_label.len() <= MAX_ISSUER_LABEL_LEN,
            SolarProofError::InvalidIssuerLabel
        );

        // Version monotonicity within a lineage: a superseding record must
        // reference same-project evidence with exactly version - 1.
        let mut supersedes_key: Option<Pubkey> = None;
        if let Some(superseded) = &ctx.accounts.superseded_evidence {
            require_keys_eq!(
                superseded.project,
                project.key(),
                SolarProofError::EvidenceProjectMismatch
            );
            require!(
                superseded.status == EvidenceStatus::Committed,
                SolarProofError::SupersedesNotCommitted
            );
            require!(
                version == superseded.version.checked_add(1).ok_or(SolarProofError::Overflow)?,
                SolarProofError::NonMonotonicVersion
            );
            require!(evidence_id != superseded.evidence_id, SolarProofError::InvalidVersion);
            supersedes_key = Some(superseded.key());
        } else {
            require!(version == 1, SolarProofError::NonMonotonicVersion);
        }

        let now = Clock::get()?.unix_timestamp;
        let evidence = &mut ctx.accounts.evidence;
        evidence.project = project.key();
        evidence.evidence_id = evidence_id;
        evidence.submitter = ctx.accounts.submitter.key();
        evidence.sha256 = sha256;
        evidence.uri = uri;
        evidence.evidence_type = evidence_type;
        evidence.issuer_label = issuer_label;
        evidence.issued_at = issued_at;
        evidence.committed_at = now;
        evidence.version = version;
        evidence.supersedes = supersedes_key;
        evidence.status = EvidenceStatus::Committed;
        evidence.bump = ctx.bumps.evidence;

        // Mark the superseded record as superseded (history preserved, never erased).
        if let Some(superseded) = &mut ctx.accounts.superseded_evidence {
            superseded.status = EvidenceStatus::Superseded;
        }

        project.evidence_count = project
            .evidence_count
            .checked_add(1)
            .ok_or(SolarProofError::Overflow)?;
        project.updated_at = now;

        emit!(EvidenceCommitted {
            project: project.key(),
            evidence: evidence.key(),
            evidence_id,
            digest: sha256,
            submitter: evidence.submitter,
            version,
        });
        Ok(())
    }

    /// Revoke an evidence record. Authorized project creator or admin signs.
    /// Record remains inspectable; never erased.
    pub fn revoke_evidence(ctx: Context<RevokeEvidence>, reason_code: u16) -> Result<()> {
        require!(!ctx.accounts.config.paused, SolarProofError::Paused);
        let is_admin = ctx.accounts.authority.key() == ctx.accounts.config.admin;
        require!(
            ctx.accounts.authority.key() == ctx.accounts.project.creator || is_admin,
            SolarProofError::Unauthorized
        );
        let evidence = &mut ctx.accounts.evidence;
        require!(
            evidence.status != EvidenceStatus::Revoked,
            SolarProofError::AlreadyRevoked
        );
        evidence.status = EvidenceStatus::Revoked;
        emit!(EvidenceRevoked {
            project: evidence.project,
            evidence: evidence.key(),
            actor: ctx.accounts.authority.key(),
            reason_code,
        });
        Ok(())
    }

    /// Emergency pause / unpause. Admin only. Pause blocks all mutation instructions.
    pub fn set_paused(ctx: Context<SetPaused>, paused: bool) -> Result<()> {
        require_keys_eq!(
            ctx.accounts.admin.key(),
            ctx.accounts.config.admin,
            SolarProofError::Unauthorized
        );
        ctx.accounts.config.paused = paused;
        emit!(PausedSet {
            config: ctx.accounts.config.key(),
            admin: ctx.accounts.admin.key(),
            paused,
        });
        Ok(())
    }
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

#[account]
#[derive(InitSpace)]
pub struct ProtocolConfig {
    pub admin: Pubkey,      // 32
    pub paused: bool,       // 1
    pub version: u8,        // 1
    pub project_count: u64, // 8
    pub bump: u8,           // 1
}

#[account]
pub struct Project {
    pub project_id: u64,                 // 8
    pub creator: Pubkey,                 // 32
    pub name: String,                    // 4 + MAX_NAME_LEN
    pub description_uri: String,         // 4 + MAX_URI_LEN
    pub location_label: String,          // 4 + MAX_LOCATION_LEN
    pub capacity_kw: Option<u64>,        // 1 + 8
    pub energy_kwh_declared: Option<u64>, // 1 + 8
    pub status: ProjectStatus,           // 1
    pub created_at: i64,                 // 8
    pub updated_at: i64,                 // 8
    pub evidence_count: u32,             // 4
    pub bump: u8,                        // 1
}

impl Project {
    pub const SPACE: usize = 8
        + 8
        + 32
        + (4 + MAX_NAME_LEN)
        + (4 + MAX_URI_LEN)
        + (4 + MAX_LOCATION_LEN)
        + (1 + 8)
        + (1 + 8)
        + 1
        + 8
        + 8
        + 4
        + 1;
}

#[account]
pub struct Evidence {
    pub project: Pubkey,          // 32
    pub evidence_id: u64,         // 8
    pub submitter: Pubkey,        // 32
    pub sha256: [u8; 32],         // 32
    pub uri: String,              // 4 + MAX_URI_LEN
    pub evidence_type: EvidenceType, // 1
    pub issuer_label: String,     // 4 + MAX_ISSUER_LABEL_LEN
    pub issued_at: Option<i64>,   // 1 + 8
    pub committed_at: i64,        // 8
    pub version: u32,             // 4
    pub supersedes: Option<Pubkey>, // 1 + 32
    pub status: EvidenceStatus,   // 1
    pub bump: u8,                 // 1
}

impl Evidence {
    pub const SPACE: usize = 8
        + 32
        + 8
        + 32
        + 32
        + (4 + MAX_URI_LEN)
        + 1
        + (4 + MAX_ISSUER_LABEL_LEN)
        + (1 + 8)
        + 8
        + 4
        + (1 + 32)
        + 1
        + 1;
}

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum ProjectStatus {
    Draft,
    Active,
    Paused,
    Archived,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum EvidenceType {
    InstallationReport,
    GenerationReport,
    MaintenanceReport,
    OwnershipDocument,
    Other,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum EvidenceStatus {
    Committed,
    Superseded,
    Revoked,
}

// ---------------------------------------------------------------------------
// Contexts
// ---------------------------------------------------------------------------

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,

    #[account(
        init,
        payer = admin,
        space = 8 + ProtocolConfig::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, ProtocolConfig>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(project_id: u64)]
pub struct CreateProject<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump
    )]
    pub config: Account<'info, ProtocolConfig>,

    #[account(
        init,
        payer = creator,
        space = Project::SPACE,
        seeds = [PROJECT_SEED, project_id.to_le_bytes().as_ref()],
        bump
    )]
    pub project: Account<'info, Project>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateProject<'info> {
    pub authority: Signer<'info>,

    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,

    #[account(
        mut,
        seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()],
        bump = project.bump
    )]
    pub project: Account<'info, Project>,
}

#[derive(Accounts)]
#[instruction(evidence_id: u64)]
pub struct CommitEvidence<'info> {
    #[account(mut)]
    pub submitter: Signer<'info>,

    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,

    #[account(
        mut,
        seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()],
        bump = project.bump
    )]
    pub project: Account<'info, Project>,

    #[account(
        init,
        payer = submitter,
        space = Evidence::SPACE,
        seeds = [EVIDENCE_SEED, project.key().as_ref(), evidence_id.to_le_bytes().as_ref()],
        bump
    )]
    pub evidence: Account<'info, Evidence>,

    /// Optional prior evidence record in the same lineage being superseded.
    /// Verified inside the instruction (same project, committed, version chain).
    /// Evidence accounts are only created at canonical PDAs by this program.
    #[account(mut)]
    pub superseded_evidence: Option<Account<'info, Evidence>>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RevokeEvidence<'info> {
    pub authority: Signer<'info>,

    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,

    #[account(
        seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()],
        bump = project.bump
    )]
    pub project: Account<'info, Project>,

    #[account(
        mut,
        seeds = [EVIDENCE_SEED, project.key().as_ref(), evidence.evidence_id.to_le_bytes().as_ref()],
        bump = evidence.bump,
        has_one = project
    )]
    pub evidence: Account<'info, Evidence>,
}

#[derive(Accounts)]
pub struct SetPaused<'info> {
    pub admin: Signer<'info>,

    #[account(
        mut,
        seeds = [CONFIG_SEED],
        bump = config.bump
    )]
    pub config: Account<'info, ProtocolConfig>,
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

#[event]
pub struct ProtocolInitialized {
    pub config: Pubkey,
    pub admin: Pubkey,
    pub version: u8,
}

#[event]
pub struct ProjectCreated {
    pub project: Pubkey,
    pub project_id: u64,
    pub creator: Pubkey,
}

#[event]
pub struct ProjectUpdated {
    pub project: Pubkey,
    pub updater: Pubkey,
}

#[event]
pub struct EvidenceCommitted {
    pub project: Pubkey,
    pub evidence: Pubkey,
    pub evidence_id: u64,
    pub digest: [u8; 32],
    pub submitter: Pubkey,
    pub version: u32,
}

#[event]
pub struct EvidenceRevoked {
    pub project: Pubkey,
    pub evidence: Pubkey,
    pub actor: Pubkey,
    pub reason_code: u16,
}

#[event]
pub struct PausedSet {
    pub config: Pubkey,
    pub admin: Pubkey,
    pub paused: bool,
}

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

#[error_code]
pub enum SolarProofError {
    #[msg("protocol is paused")]
    Paused,
    #[msg("project_id must equal next sequential id")]
    InvalidProjectId,
    #[msg("name empty or too long")]
    InvalidName,
    #[msg("invalid or insecure URI (credentials / scheme / length)")]
    InvalidUri,
    #[msg("location label too long")]
    InvalidLocation,
    #[msg("capacity must be positive when provided")]
    InvalidCapacity,
    #[msg("caller not authorized")]
    Unauthorized,
    #[msg("project not in mutable status")]
    ProjectNotMutable,
    #[msg("version must be >= 1")]
    InvalidVersion,
    #[msg("digest must be 32 non-zero bytes")]
    InvalidDigest,
    #[msg("issuer label too long")]
    InvalidIssuerLabel,
    #[msg("evidence version not monotonic for lineage")]
    NonMonotonicVersion,
    #[msg("superseded evidence must reference same-project record")]
    EvidenceProjectMismatch,
    #[msg("superseded evidence must currently be committed")]
    SupersedesNotCommitted,
    #[msg("evidence already revoked")]
    AlreadyRevoked,
    #[msg("arithmetic overflow")]
    Overflow,
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

fn is_valid_name(name: &str) -> bool {
    !name.is_empty() && name.len() <= MAX_NAME_LEN
}

/// URI may be empty. If non-empty, bound length and reject embedded credentials
/// (`user:pass@`) and non-https/ipfs schemes. Never store secrets on-chain.
fn is_valid_uri_or_empty(uri: &str, max_len: usize) -> bool {
    if uri.is_empty() {
        return true;
    }
    if uri.len() > max_len {
        return false;
    }
    // Reject credentials in authority component.
    if let Some(scheme_end) = uri.find("://") {
        let rest = &uri[scheme_end + 3..];
        let authority_end = rest.find('/').unwrap_or(rest.len());
        let authority = &rest[..authority_end];
        if authority.contains('@') {
            return false;
        }
        let scheme = &uri[..scheme_end];
        return scheme == "https" || scheme == "ipfs";
    }
    // ipfs://... handled above; bare ipfs CID form "ipfs/<cid>" allowed
    if uri.starts_with("ipfs/") {
        return true;
    }
    false
}
