import { getAddressEncoder, type Address } from "@solana/kit";
import { SEEDS } from "@solarproof/protocol";
import { getProgramDerivedAddress, type ProgramDerivedAddress } from "@solana/kit";

const addressEncoder = getAddressEncoder();

function u64le(n: bigint | number): Uint8Array {
  const out = new Uint8Array(8);
  new DataView(out.buffer).setBigUint64(0, BigInt(n), true);
  return out;
}

const utf8 = new TextEncoder();

export async function findConfigPda(programId: Address): Promise<ProgramDerivedAddress> {
  return getProgramDerivedAddress({ programAddress: programId, seeds: [utf8.encode(SEEDS.config)] });
}

export async function findProjectPda(programId: Address, projectId: bigint | number): Promise<ProgramDerivedAddress> {
  return getProgramDerivedAddress({
    programAddress: programId,
    seeds: [utf8.encode(SEEDS.project), u64le(projectId)],
  });
}

export async function findEvidencePda(
  programId: Address,
  project: Address,
  evidenceId: bigint | number,
): Promise<ProgramDerivedAddress> {
  return getProgramDerivedAddress({
    programAddress: programId,
    seeds: [utf8.encode(SEEDS.evidence), addressEncoder.encode(project), u64le(evidenceId)],
  });
}
