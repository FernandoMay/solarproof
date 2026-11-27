//! NikoSun SolarProof — Solana / Anchor program.
//!
//! Two layers:
//! 1. **Evidence layer** (MVP): solar project registry + verifiable SHA-256 evidence commitments.
//! 2. **Financial layer** (ported from NikoSun Stellar, adapted): participation purchase,
//!    revenue deposit, proportional claims, sales withdrawal. Uses native SOL and a vault PDA.
//!
//! On-chain records prove *what was committed by which wallet*, not that a physical solar
//! plant exists, that a document is authentic, or that any energy figure is correct.

use anchor_lang::prelude::*;
use anchor_lang::system_program;

declare_id!("BbuLUjYJTKv6QVxxaG4cCQhbiZR1DqBgYGk4RCtH22Tu");

// ---------------------------------------------------------------------------
// Bounds & constants
// ---------------------------------------------------------------------------

pub const PROTOCOL_VERSION: u8 = 1;

pub const CONFIG_SEED: &[u8] = b"config";
pub const PROJECT_SEED: &[u8] = b"project";
pub const EVIDENCE_SEED: &[u8] = b"evidence";
pub const PARTICIPATION_SEED: &[u8] = b"participation";
pub const VAULT_SEED: &[u8] = b"vault";

pub const MAX_NAME_LEN: usize = 64;
pub const MAX_URI_LEN: usize = 200;
pub const MAX_LOCATION_LEN: usize = 64;
pub const MAX_ISSUER_LABEL_LEN: usize = 64;

pub const SHA256_LEN: usize = 32;

/// Reward precision multiplier (1e18), matching NikoSun Stellar.
pub const PRECISION: u128 = 1_000_000_000_000_000_000;

// ---------------------------------------------------------------------------
// Program
// ---------------------------------------------------------------------------

#[program]
pub mod solarproof {
    use super::*;

    // ---- Config ----

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.admin.key();
        config.paused = false;
        config.version = PROTOCOL_VERSION;
        config.project_count = 0;
        config.bump = ctx.bumps.config;
        emit!(ProtocolInitialized { config: config.key(), admin: config.admin, version: config.version });
        Ok(())
    }

    // ---- Projects ----

    pub fn create_project(
        ctx: Context<CreateProject>,
        project_id: u64,
        name: String,
        description_uri: String,
        location_label: String,
        capacity_kw: Option<u64>,
        total_supply: u64,
        price_lamports: u64,
        min_purchase: u64,
    ) -> Result<()> {
        let config = &mut ctx.accounts.config;
        require!(!config.paused, SolarProofError::Paused);
        require!(project_id == config.project_count, SolarProofError::InvalidProjectId);
        require!(is_valid_name(&name), SolarProofError::InvalidName);
        require!(is_valid_uri_or_empty(&description_uri, MAX_URI_LEN), SolarProofError::InvalidUri);
        require!(location_label.len() <= MAX_LOCATION_LEN, SolarProofError::InvalidLocation);
        if let Some(kw) = capacity_kw { require!(kw > 0, SolarProofError::InvalidCapacity); }
        require!(total_supply > 0, SolarProofError::InvalidSupply);
        require!(price_lamports > 0, SolarProofError::InvalidPrice);
        require!(min_purchase > 0 && min_purchase <= total_supply, SolarProofError::InvalidMinPurchase);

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
        project.total_supply = total_supply;
        project.minted = 0;
        project.min_purchase = min_purchase;
        project.price_lamports = price_lamports;
        project.sales_balance = 0;
        project.total_revenue = 0;
        project.reward_per_token = 0;

        config.project_count = config.project_count.checked_add(1).ok_or(SolarProofError::Overflow)?;
        emit!(ProjectCreated { project: project.key(), project_id, creator: project.creator });
        Ok(())
    }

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
        require!(ctx.accounts.authority.key() == project.creator || is_admin, SolarProofError::Unauthorized);
        require!(is_valid_name(&name), SolarProofError::InvalidName);
        require!(is_valid_uri_or_empty(&description_uri, MAX_URI_LEN), SolarProofError::InvalidUri);
        require!(location_label.len() <= MAX_LOCATION_LEN, SolarProofError::InvalidLocation);
        if let Some(kw) = capacity_kw { require!(kw > 0, SolarProofError::InvalidCapacity); }

        project.name = name;
        project.description_uri = description_uri;
        project.location_label = location_label;
        project.capacity_kw = capacity_kw;
        project.energy_kwh_declared = energy_kwh_declared;
        project.status = status;
        project.updated_at = Clock::get()?.unix_timestamp;
        emit!(ProjectUpdated { project: project.key(), updater: ctx.accounts.authority.key() });
        Ok(())
    }

    pub fn update_energy(ctx: Context<UpdateEnergy>, energy_delta: u64) -> Result<()> {
        require!(!ctx.accounts.config.paused, SolarProofError::Paused);
        let project = &mut ctx.accounts.project;
        require!(ctx.accounts.caller.key() == project.creator, SolarProofError::Unauthorized);
        require!(project.status == ProjectStatus::Active, SolarProofError::ProjectNotMutable);
        project.energy_kwh_declared = Some(project.energy_kwh_declared.unwrap_or(0).saturating_add(energy_delta));
        project.updated_at = Clock::get()?.unix_timestamp;
        Ok(())
    }

    // ---- Evidence ----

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
        require!(ctx.accounts.submitter.key() == project.creator, SolarProofError::Unauthorized);
        require!(project.status == ProjectStatus::Active || project.status == ProjectStatus::Draft, SolarProofError::ProjectNotMutable);
        require!(version >= 1, SolarProofError::InvalidVersion);
        require!(sha256 != [0u8; SHA256_LEN], SolarProofError::InvalidDigest);
        require!(is_valid_uri_or_empty(&uri, MAX_URI_LEN), SolarProofError::InvalidUri);
        require!(issuer_label.len() <= MAX_ISSUER_LABEL_LEN, SolarProofError::InvalidIssuerLabel);

        let mut supersedes_key: Option<Pubkey> = None;
        if let Some(superseded) = &ctx.accounts.superseded_evidence {
            require_keys_eq!(superseded.project, project.key(), SolarProofError::EvidenceProjectMismatch);
            require!(superseded.status == EvidenceStatus::Committed, SolarProofError::SupersedesNotCommitted);
            require!(version == superseded.version.checked_add(1).ok_or(SolarProofError::Overflow)?, SolarProofError::NonMonotonicVersion);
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

        if let Some(superseded) = &mut ctx.accounts.superseded_evidence {
            superseded.status = EvidenceStatus::Superseded;
        }

        project.evidence_count = project.evidence_count.checked_add(1).ok_or(SolarProofError::Overflow)?;
        project.updated_at = now;

        emit!(EvidenceCommitted { project: project.key(), evidence: evidence.key(), evidence_id, digest: sha256, submitter: evidence.submitter, version });
        Ok(())
    }

    pub fn revoke_evidence(ctx: Context<RevokeEvidence>, reason_code: u16) -> Result<()> {
        require!(!ctx.accounts.config.paused, SolarProofError::Paused);
        let is_admin = ctx.accounts.authority.key() == ctx.accounts.config.admin;
        require!(ctx.accounts.authority.key() == ctx.accounts.project.creator || is_admin, SolarProofError::Unauthorized);
        let evidence = &mut ctx.accounts.evidence;
        require!(evidence.status != EvidenceStatus::Revoked, SolarProofError::AlreadyRevoked);
        evidence.status = EvidenceStatus::Revoked;
        emit!(EvidenceRevoked { project: evidence.project, evidence: evidence.key(), actor: ctx.accounts.authority.key(), reason_code });
        Ok(())
    }

    pub fn set_paused(ctx: Context<SetPaused>, paused: bool) -> Result<()> {
        require_keys_eq!(ctx.accounts.admin.key(), ctx.accounts.config.admin, SolarProofError::Unauthorized);
        ctx.accounts.config.paused = paused;
        emit!(PausedSet { config: ctx.accounts.config.key(), admin: ctx.accounts.admin.key(), paused });
        Ok(())
    }

    // ---- Financial layer (ported from NikoSun Stellar) ----

    /// Purchase participation in a project with native SOL.
    /// Creates/updates a Participation account for the buyer.
    pub fn purchase(ctx: Context<Purchase>, amount: u64) -> Result<()> {
        let config = &ctx.accounts.config;
        require!(!config.paused, SolarProofError::Paused);
        let project = &mut ctx.accounts.project;
        require!(project.status == ProjectStatus::Active, SolarProofError::ProjectNotMutable);
        require!(amount >= project.min_purchase, SolarProofError::BelowMinimum);
        require!(project.minted.checked_add(amount).map(|v| v <= project.total_supply).unwrap_or(false), SolarProofError::InsufficientSupply);

        let total_price = project.price_lamports.checked_mul(amount).ok_or(SolarProofError::Overflow)?;
        let vault = ctx.accounts.vault.key();

        // Transfer SOL: buyer -> vault
        system_program::transfer(
            CpiContext::new(ctx.accounts.system_program.to_account_info(), system_program::Transfer { from: ctx.accounts.buyer.to_account_info(), to: ctx.accounts.vault.to_account_info() }),
            total_price,
        )?;

        // Settle rewards at old balance before balance changes
        let participation = &mut ctx.accounts.participation;
        let is_new = participation.holder == Pubkey::default();
        if is_new {
            participation.project = project.key();
            participation.holder = ctx.accounts.buyer.key();
            participation.token_balance = 0;
            participation.reward_checkpoint = project.reward_per_token;
            participation.pending_claim = 0;
            participation.total_claimed = 0;
            participation.bump = ctx.bumps.participation;
        }

        let current_balance = participation.token_balance;
        let paid = participation.reward_checkpoint;

        if current_balance > 0 {
            let reward_delta = project.reward_per_token.checked_sub(paid).unwrap_or(0);
            let newly_earned = (current_balance as u128).checked_mul(reward_delta).ok_or(SolarProofError::Overflow)? / PRECISION;
            if newly_earned > 0 {
                participation.pending_claim = participation.pending_claim.checked_add(newly_earned as u64).ok_or(SolarProofError::Overflow)?;
            }
        }
        participation.reward_checkpoint = project.reward_per_token;

        // Update project state
        project.minted = project.minted.checked_add(amount).ok_or(SolarProofError::Overflow)?;
        project.sales_balance = project.sales_balance.checked_add(total_price).ok_or(SolarProofError::Overflow)?;
        project.total_revenue = project.total_revenue.checked_add(total_price).ok_or(SolarProofError::Overflow)?;

        // Update participation balance
        participation.token_balance = participation.token_balance.checked_add(amount).ok_or(SolarProofError::Overflow)?;

        emit!(ParticipationPurchased { project: project.key(), buyer: ctx.accounts.buyer.key(), amount, total_price });
        Ok(())
    }

    /// Creator deposits revenue for distribution to participation holders.
    pub fn deposit_revenue(ctx: Context<DepositRevenue>, amount: u64, energy_delta: u64) -> Result<()> {
        let config = &ctx.accounts.config;
        require!(!config.paused, SolarProofError::Paused);
        let project = &mut ctx.accounts.project;
        require!(ctx.accounts.depositor.key() == project.creator, SolarProofError::Unauthorized);
        require!(project.status == ProjectStatus::Active, SolarProofError::ProjectNotMutable);
        require!(amount > 0, SolarProofError::InvalidAmount);
        require!(project.minted > 0, SolarProofError::NoTokensMinted);

        // Transfer SOL: depositor -> vault
        system_program::transfer(
            CpiContext::new(ctx.accounts.system_program.to_account_info(), system_program::Transfer { from: ctx.accounts.depositor.to_account_info(), to: ctx.accounts.vault.to_account_info() }),
            amount,
        )?;

        // reward_increase = amount * PRECISION / minted
        let reward_increase = (amount as u128).checked_mul(PRECISION).ok_or(SolarProofError::Overflow)? / (project.minted as u128);
        require!(reward_increase > 0, SolarProofError::RewardTooSmall);

        project.reward_per_token = project.reward_per_token.checked_add(reward_increase).ok_or(SolarProofError::Overflow)?;
        project.total_revenue = project.total_revenue.checked_add(amount).ok_or(SolarProofError::Overflow)?;
        if energy_delta > 0 {
            project.energy_kwh_declared = Some(project.energy_kwh_declared.unwrap_or(0).saturating_add(energy_delta));
        }
        project.updated_at = Clock::get()?.unix_timestamp;

        emit!(RevenueDeposited { project: project.key(), depositor: ctx.accounts.depositor.key(), amount, energy_delta });
        Ok(())
    }

    /// Holder claims accrued revenue.
    pub fn claim_revenue(ctx: Context<ClaimRevenue>) -> Result<u64> {
        let config = &ctx.accounts.config;
        require!(!config.paused, SolarProofError::Paused);
        let project = &ctx.accounts.project;
        let participation = &mut ctx.accounts.participation;
        require!(participation.holder == ctx.accounts.holder.key(), SolarProofError::Unauthorized);

        let balance = participation.token_balance;
        let checkpoint = participation.reward_checkpoint;
        let reward_delta = project.reward_per_token.checked_sub(checkpoint).unwrap_or(0);
        let accrued = (balance as u128).checked_mul(reward_delta).ok_or(SolarProofError::Overflow)? / PRECISION;
        let pending = participation.pending_claim as u128;
        let earned = accrued.checked_add(pending).ok_or(SolarProofError::Overflow)?;
        if earned == 0 { return Ok(0); }
        require!(earned <= u64::MAX as u128, SolarProofError::Overflow);

        // Update checkpoint and clear pending
        participation.reward_checkpoint = project.reward_per_token;
        participation.pending_claim = 0;
        participation.total_claimed = participation.total_claimed.checked_add(earned as u64).ok_or(SolarProofError::Overflow)?;

        // Transfer SOL: vault -> holder
        let vault_bump = ctx.bumps.vault;
        let project_key = project.key();
        let vault_seeds: &[&[u8]] = &[VAULT_SEED, project_key.as_ref(), &[vault_bump]];
        let signer_seeds = &[vault_seeds];
        system_program::transfer(
            CpiContext::new_with_signer(ctx.accounts.system_program.to_account_info(), system_program::Transfer { from: ctx.accounts.vault.to_account_info(), to: ctx.accounts.holder.to_account_info() }, signer_seeds),
            earned as u64,
        )?;

        emit!(RevenueClaimed { project: project.key(), holder: ctx.accounts.holder.key(), amount: earned as u64 });
        Ok(earned as u64)
    }

    /// Creator withdraws sales balance.
    pub fn withdraw_sales(ctx: Context<WithdrawSales>, amount: u64) -> Result<()> {
        let config = &ctx.accounts.config;
        require!(!config.paused, SolarProofError::Paused);
        let project_key = ctx.accounts.project.key();
        let project = &mut ctx.accounts.project;
        require!(ctx.accounts.caller.key() == project.creator, SolarProofError::Unauthorized);
        require!(amount > 0, SolarProofError::InvalidAmount);
        require!(project.sales_balance >= amount, SolarProofError::InsufficientSalesBalance);

        project.sales_balance = project.sales_balance.checked_sub(amount).ok_or(SolarProofError::Overflow)?;

        let vault_bump = ctx.bumps.vault;
        let vault_seeds: &[&[u8]] = &[VAULT_SEED, project_key.as_ref(), &[vault_bump]];
        let signer_seeds = &[vault_seeds];
        system_program::transfer(
            CpiContext::new_with_signer(ctx.accounts.system_program.to_account_info(), system_program::Transfer { from: ctx.accounts.vault.to_account_info(), to: ctx.accounts.caller.to_account_info() }, signer_seeds),
            amount,
        )?;

        emit!(SalesWithdrawn { project: project.key(), caller: ctx.accounts.caller.key(), amount });
        Ok(())
    }
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

#[account]
pub struct ProtocolConfig {
    pub admin: Pubkey,
    pub paused: bool,
    pub version: u8,
    pub project_count: u64,
    pub bump: u8,
}

impl ProtocolConfig {
    pub const SPACE: usize = 8 + 32 + 1 + 1 + 8 + 1;
}

#[account]
pub struct Project {
    pub project_id: u64,
    pub creator: Pubkey,
    pub name: String,
    pub description_uri: String,
    pub location_label: String,
    pub capacity_kw: Option<u64>,
    pub energy_kwh_declared: Option<u64>,
    pub status: ProjectStatus,
    pub created_at: i64,
    pub updated_at: i64,
    pub evidence_count: u32,
    pub bump: u8,
    // Financial fields
    pub total_supply: u64,
    pub minted: u64,
    pub min_purchase: u64,
    pub price_lamports: u64,
    pub sales_balance: u64,
    pub total_revenue: u64,
    pub reward_per_token: u128,
}

impl Project {
    pub const SPACE: usize = 8
        + 8 + 32
        + (4 + MAX_NAME_LEN) + (4 + MAX_URI_LEN) + (4 + MAX_LOCATION_LEN)
        + (1 + 8) + (1 + 8) + 1 + 8 + 8 + 4 + 1
        + 8 + 8 + 8 + 8 + 8 + 8 + 16;
}

#[account]
pub struct Evidence {
    pub project: Pubkey,
    pub evidence_id: u64,
    pub submitter: Pubkey,
    pub sha256: [u8; 32],
    pub uri: String,
    pub evidence_type: EvidenceType,
    pub issuer_label: String,
    pub issued_at: Option<i64>,
    pub committed_at: i64,
    pub version: u32,
    pub supersedes: Option<Pubkey>,
    pub status: EvidenceStatus,
    pub bump: u8,
}

impl Evidence {
    pub const SPACE: usize = 8
        + 32 + 8 + 32 + 32 + (4 + MAX_URI_LEN) + 1 + (4 + MAX_ISSUER_LABEL_LEN)
        + (1 + 8) + 8 + 4 + (1 + 32) + 1 + 1;
}

#[account]
pub struct Participation {
    pub project: Pubkey,
    pub holder: Pubkey,
    pub token_balance: u64,
    pub reward_checkpoint: u128,
    pub pending_claim: u64,
    pub total_claimed: u64,
    pub bump: u8,
}

impl Participation {
    pub const SPACE: usize = 8 + 32 + 32 + 8 + 16 + 8 + 8 + 1;
}

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum ProjectStatus { Draft, Active, Paused, Archived }

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum EvidenceType { InstallationReport, GenerationReport, MaintenanceReport, OwnershipDocument, Other }

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug)]
pub enum EvidenceStatus { Committed, Superseded, Revoked }

// ---------------------------------------------------------------------------
// Contexts
// ---------------------------------------------------------------------------

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + ProtocolConfig::SPACE, seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, ProtocolConfig>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(project_id: u64)]
pub struct CreateProject<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(init, payer = creator, space = Project::SPACE, seeds = [PROJECT_SEED, project_id.to_le_bytes().as_ref()], bump)]
    pub project: Account<'info, Project>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateProject<'info> {
    pub authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(mut, seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()], bump = project.bump)]
    pub project: Account<'info, Project>,
}

#[derive(Accounts)]
pub struct UpdateEnergy<'info> {
    pub caller: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(mut, seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()], bump = project.bump)]
    pub project: Account<'info, Project>,
}

#[derive(Accounts)]
#[instruction(evidence_id: u64)]
pub struct CommitEvidence<'info> {
    #[account(mut)]
    pub submitter: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(mut, seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()], bump = project.bump)]
    pub project: Account<'info, Project>,
    #[account(init, payer = submitter, space = Evidence::SPACE, seeds = [EVIDENCE_SEED, project.key().as_ref(), evidence_id.to_le_bytes().as_ref()], bump)]
    pub evidence: Account<'info, Evidence>,
    #[account(mut)]
    pub superseded_evidence: Option<Account<'info, Evidence>>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RevokeEvidence<'info> {
    pub authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()], bump = project.bump)]
    pub project: Account<'info, Project>,
    #[account(mut, seeds = [EVIDENCE_SEED, project.key().as_ref(), evidence.evidence_id.to_le_bytes().as_ref()], bump = evidence.bump, has_one = project)]
    pub evidence: Account<'info, Evidence>,
}

#[derive(Accounts)]
pub struct SetPaused<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
}

// Financial contexts

#[derive(Accounts)]
pub struct Purchase<'info> {
    #[account(mut)]
    pub buyer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(mut, seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()], bump = project.bump)]
    pub project: Account<'info, Project>,
    #[account(
        init_if_needed,
        payer = buyer,
        space = Participation::SPACE,
        seeds = [PARTICIPATION_SEED, project.key().as_ref(), buyer.key().as_ref()],
        bump
    )]
    pub participation: Account<'info, Participation>,
    /// CHECK: vault PDA holds SOL for THIS project; verified by seeds
    #[account(mut, seeds = [VAULT_SEED, project.key().as_ref()], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct DepositRevenue<'info> {
    #[account(mut)]
    pub depositor: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(mut, seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()], bump = project.bump)]
    pub project: Account<'info, Project>,
    /// CHECK: vault PDA for this project
    #[account(mut, seeds = [VAULT_SEED, project.key().as_ref()], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ClaimRevenue<'info> {
    #[account(mut)]
    pub holder: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()], bump = project.bump)]
    pub project: Account<'info, Project>,
    #[account(mut, seeds = [PARTICIPATION_SEED, project.key().as_ref(), holder.key().as_ref()], bump = participation.bump)]
    pub participation: Account<'info, Participation>,
    /// CHECK: vault PDA for this project
    #[account(mut, seeds = [VAULT_SEED, project.key().as_ref()], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct WithdrawSales<'info> {
    #[account(mut)]
    pub caller: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, ProtocolConfig>,
    #[account(mut, seeds = [PROJECT_SEED, project.project_id.to_le_bytes().as_ref()], bump = project.bump)]
    pub project: Account<'info, Project>,
    /// CHECK: vault PDA for this project
    #[account(mut, seeds = [VAULT_SEED, project.key().as_ref()], bump)]
    pub vault: SystemAccount<'info>,
    pub system_program: Program<'info, System>,
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

#[event]
pub struct ProtocolInitialized { pub config: Pubkey, pub admin: Pubkey, pub version: u8 }

#[event]
pub struct ProjectCreated { pub project: Pubkey, pub project_id: u64, pub creator: Pubkey }

#[event]
pub struct ProjectUpdated { pub project: Pubkey, pub updater: Pubkey }

#[event]
pub struct EvidenceCommitted { pub project: Pubkey, pub evidence: Pubkey, pub evidence_id: u64, pub digest: [u8; 32], pub submitter: Pubkey, pub version: u32 }

#[event]
pub struct EvidenceRevoked { pub project: Pubkey, pub evidence: Pubkey, pub actor: Pubkey, pub reason_code: u16 }

#[event]
pub struct PausedSet { pub config: Pubkey, pub admin: Pubkey, pub paused: bool }

#[event]
pub struct ParticipationPurchased { pub project: Pubkey, pub buyer: Pubkey, pub amount: u64, pub total_price: u64 }

#[event]
pub struct RevenueDeposited { pub project: Pubkey, pub depositor: Pubkey, pub amount: u64, pub energy_delta: u64 }

#[event]
pub struct RevenueClaimed { pub project: Pubkey, pub holder: Pubkey, pub amount: u64 }

#[event]
pub struct SalesWithdrawn { pub project: Pubkey, pub caller: Pubkey, pub amount: u64 }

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
    #[msg("invalid or insecure URI")]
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
    #[msg("total supply must be > 0")]
    InvalidSupply,
    #[msg("price must be > 0")]
    InvalidPrice,
    #[msg("invalid min_purchase")]
    InvalidMinPurchase,
    #[msg("below minimum purchase")]
    BelowMinimum,
    #[msg("insufficient supply")]
    InsufficientSupply,
    #[msg("amount must be > 0")]
    InvalidAmount,
    #[msg("no tokens minted yet")]
    NoTokensMinted,
    #[msg("reward increase too small")]
    RewardTooSmall,
    #[msg("insufficient sales balance")]
    InsufficientSalesBalance,
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

fn is_valid_name(name: &str) -> bool {
    !name.is_empty() && name.len() <= MAX_NAME_LEN
}

fn is_valid_uri_or_empty(uri: &str, max_len: usize) -> bool {
    if uri.is_empty() { return true; }
    if uri.len() > max_len { return false; }
    if let Some(scheme_end) = uri.find("://") {
        let rest = &uri[scheme_end + 3..];
        let authority_end = rest.find('/').unwrap_or(rest.len());
        let authority = &rest[..authority_end];
        if authority.contains('@') { return false; }
        let scheme = &uri[..scheme_end];
        return scheme == "https" || scheme == "ipfs";
    }
    if uri.starts_with("ipfs/") { return true; }
    false
}
