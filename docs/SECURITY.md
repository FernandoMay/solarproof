# Security and Risk Specification

## 1. Threat model

Assets:
- Project registry integrity.
- Evidence digest integrity.
- Creator / submitter authority.
- User wallet safety.
- Off-chain evidence confidentiality.
- Transaction correctness and replay resistance.

Threat actors:
- Malicious creator submitting false documents.
- Unauthorized wallet attempting project mutation.
- Malicious or compromised storage provider.
- RPC / indexer outage or stale data.
- Phishing app or fake wallet prompt.
- Replay / duplicate submission attempts.
- Compromised program upgrade authority.

## 2. Program requirements

- Validate every signer and account owner.
- Validate PDA seeds and bump.
- Validate account relationships (Evidence.project == Project PDA).
- Enforce bounded strings / vectors.
- Use checked arithmetic.
- Prevent duplicate IDs and version rollback.
- Use explicit pause behavior.
- Define admin / creator authority rotation.
- Avoid unchecked CPI and arbitrary program IDs.
- Preserve revoked / superseded evidence history.
- Test all negative paths.

## 3. Client requirements

- Show program ID, network, transaction intent, and fee estimate.
- Never ask for seed phrase.
- Do not hide failed / unknown transaction state.
- Do not blindly resubmit after timeout.
- Validate evidence URI scheme and content type.
- Compute hash locally from exact bytes.
- Avoid logging private file contents or credentials.

## 4. Financial scope

No real-money investment or yield product in this MVP. If financial functionality is later added, obtain legal review and independent smart-contract review. A demo token or Devnet transaction must be labelled as such.

## 5. Launch gates

- Unit and integration tests pass.
- Independent review of program authority / PDA checks.
- Wallet flows tested on target device.
- Evidence mismatch / revocation tests pass.
- Program upgrade authority documented.
- Production data retention and privacy policy approved.
