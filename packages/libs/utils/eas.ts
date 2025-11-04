import { EAS, SchemaEncoder, ZERO_BYTES32 } from '@ethereum-attestation-service/eas-sdk'
import type { Signer } from 'ethers'

// Base mainnet and Base Sepolia use the same EAS contract address
export const EAS_CONTRACT_ADDRESS = '0x4200000000000000000000000000000000000021'
// TODO: Deploy schema on Base Sepolia and update this UID
// This schema UID might be from Base mainnet - verify it exists on Base Sepolia
export const CLIP_SCHEMA_UID = '0x82f0c11a0ce7f9202213b65d62e78f49334263a71275d23f16ea5b806a6e8438'
// Legacy export for backward compatibility
export const BOOKMARK_SCHEMA_UID = CLIP_SCHEMA_UID

const eas = new EAS(EAS_CONTRACT_ADDRESS)

interface AttestClipOptions {
  refUID?: string
}

export const attestClip = async (
  signer: Signer,
  url: string,
  comment: string,
  tags: string,
  options?: AttestClipOptions
) => {
  try {
    await eas.connect(signer)

    const schemaEncoder = new SchemaEncoder('string url,string comment,string tags')

    const encodedData = schemaEncoder.encodeData([
      { name: 'url', value: url, type: 'string' },
      { name: 'comment', value: comment, type: 'string' },
      { name: 'tags', value: tags, type: 'string' }
    ])

    const tx = await eas.attest({
      schema: CLIP_SCHEMA_UID,
      data: {
        recipient: await signer.getAddress(),
        expirationTime: 0n,
        revocable: true,
        refUID: options?.refUID ?? ZERO_BYTES32,
        data: encodedData
      }
    })
    const newAttestationUID = await tx.wait()
    return newAttestationUID
  } catch (error) {
    console.error('Error attesting clip:', error)
  }
}

// Legacy export for backward compatibility
export const attestBookmark = attestClip

export const revokeClip = async (signer: Signer, attestationUid: string) => {
  try {
    await eas.connect(signer)
    const tx = await eas.revoke({
      schema: CLIP_SCHEMA_UID,
      data: { uid: attestationUid }
    })

    await tx.wait()
  } catch (error) {
    console.error('Error revoking clip attestation:', error)
    throw error
  }
}
