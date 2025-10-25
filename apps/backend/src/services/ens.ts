/**
 * ENS Service
 *
 * Handles ENS (Ethereum Name Service) reverse resolution and avatar fetching.
 * Uses Ethereum mainnet RPC to resolve addresses to ENS names.
 */

import { createPublicClient, http, type PublicClient } from 'viem'
import { mainnet } from 'viem/chains'

/**
 * Validate Ethereum address format
 */
function isValidEthereumAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address)
}

/**
 * Create Ethereum public client for ENS resolution
 */
function createENSClient(rpcUrl: string): PublicClient {
  return createPublicClient({
    chain: mainnet,
    transport: http(rpcUrl)
  })
}

/**
 * Resolve ENS name from Ethereum address
 *
 * Performs reverse ENS resolution using the public resolver.
 *
 * @param address - Ethereum address to resolve
 * @param rpcUrl - Ethereum mainnet RPC URL
 * @returns ENS name or null if not found/error
 * @throws Error if address format is invalid
 */
export async function resolveENS(address: string, rpcUrl: string): Promise<string | null> {
  if (!isValidEthereumAddress(address)) {
    throw new Error('Invalid Ethereum address')
  }

  try {
    const client = createENSClient(rpcUrl)

    const ensName = await client.getEnsName({
      address: address as `0x${string}`
    })

    return ensName
  } catch (error) {
    // Log error but return null for graceful handling
    console.error(`ENS resolution failed for ${address}:`, error)
    return null
  }
}

/**
 * Get ENS avatar URL
 *
 * Fetches the avatar text record for an ENS name.
 *
 * @param ensName - ENS name (e.g., "vitalik.eth")
 * @param rpcUrl - Ethereum mainnet RPC URL
 * @returns Avatar URL or null if not found/error
 */
export async function getENSAvatar(ensName: string, rpcUrl: string): Promise<string | null> {
  try {
    const client = createENSClient(rpcUrl)

    const avatarUrl = await client.getEnsAvatar({
      name: ensName
    })

    return avatarUrl
  } catch (error) {
    // Log error but return null for graceful handling
    console.error(`ENS avatar fetch failed for ${ensName}:`, error)
    return null
  }
}

/**
 * Resolve address from ENS name
 *
 * Performs forward ENS resolution (name to address).
 *
 * @param ensName - ENS name (e.g., "vitalik.eth")
 * @param rpcUrl - Ethereum mainnet RPC URL
 * @returns Ethereum address or null if not found/error
 */
export async function resolveENSAddress(ensName: string, rpcUrl: string): Promise<string | null> {
  try {
    const client = createENSClient(rpcUrl)

    const address = await client.getEnsAddress({
      name: ensName
    })

    return address
  } catch (error) {
    // Log error but return null for graceful handling
    console.error(`ENS address resolution failed for ${ensName}:`, error)
    return null
  }
}

/**
 * Determine if ENS data should be refreshed
 *
 * Implements refresh logic:
 * - Never verified: refresh
 * - Otherwise: refresh if >24 hours old
 *
 * @param lastVerified - ISO timestamp of last verification or null
 * @returns true if should refresh, false otherwise
 */
export function shouldRefreshENS(lastVerified: string | null): boolean {
  // Never verified
  if (!lastVerified) {
    return true
  }

  const lastVerifiedDate = new Date(lastVerified)
  const now = new Date()
  const hoursSinceVerified = (now.getTime() - lastVerifiedDate.getTime()) / (1000 * 60 * 60)

  // Refresh every 24 hours
  return hoursSinceVerified > 24
}
