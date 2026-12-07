import { ExtensionType, getExtensionData, TOKEN_2022_PROGRAM_ID, unpackMint } from "@solana/spl-token";
import { unpack as unpackTokenMetadata } from "@solana/spl-token-metadata";
import { PublicKey, type AccountInfo } from "@solana/web3.js";
import { cacheGet, cacheSet } from "./cache";
import { getConnection } from "./solana";
import { fetchJupiterIdentity, fetchOffchainMetadata } from "./fetch-identity";
import {
  cleanMetaString,
  mergeTokenIdentity,
  parseMetaplexMetadata,
  type OnchainName,
  type TokenIdentity,
} from "./token-identity";

const METAPLEX_PROGRAM_ID = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");

export function metaplexMetadataAddress(mint: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [Buffer.from("metadata"), METAPLEX_PROGRAM_ID.toBuffer(), mint.toBuffer()],
    METAPLEX_PROGRAM_ID,
  )[0];
}

export function identityFromMintAccount(mint: PublicKey, info: AccountInfo<Buffer> | null): OnchainName | null {
  if (!info || info.owner.toBase58() !== TOKEN_2022_PROGRAM_ID.toBase58()) return null;
  try {
    const unpacked = unpackMint(mint, info, TOKEN_2022_PROGRAM_ID);
    const extension = getExtensionData(ExtensionType.TokenMetadata, unpacked.tlvData);
    if (!extension) return null;
    const meta = unpackTokenMetadata(extension);
    return {
      name: cleanMetaString(meta.name),
      symbol: cleanMetaString(meta.symbol),
      uri: cleanMetaString(meta.uri),
    };
  } catch {
    return null;
  }
}

export async function loadTokenIdentity(address: string): Promise<TokenIdentity> {
  const cacheKey = `identity:${address}`;
  const cached = cacheGet<TokenIdentity>(cacheKey);
  if (cached) return cached;

  const mintKey = new PublicKey(address);
  const [mintInfo, metadataInfo] = await getConnection().getMultipleAccountsInfo([
    mintKey,
    metaplexMetadataAddress(mintKey),
  ]);
  const fromExtension = identityFromMintAccount(mintKey, mintInfo);
  const fromMetaplex = metadataInfo?.data ? parseMetaplexMetadata(metadataInfo.data) : null;
  const onchain = fromExtension?.name ? fromExtension : (fromMetaplex ?? fromExtension);
  const [offchain, jupiter] = await Promise.all([
    onchain?.uri ? fetchOffchainMetadata(onchain.uri) : Promise.resolve(null),
    fetchJupiterIdentity(address),
  ]);
  const identity = mergeTokenIdentity({
    onchain: onchain
      ? {
          name: onchain.name || offchain?.name || null,
          symbol: onchain.symbol || offchain?.symbol || null,
          imageUrl: offchain?.imageUrl ?? null,
        }
      : offchain,
    jupiter,
  });
  cacheSet(cacheKey, identity, 10 * 60_000);
  return identity;
}
