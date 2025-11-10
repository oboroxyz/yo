/**
 * Backend API Client
 *
 * Handles communication with the yo! backend API
 */

import type { HybridClip } from '@/components/Clip'

// Support both browser (import.meta.env) and Node.js (process.env) contexts
export const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.WXT_API_BASE_URL) ||
  (typeof process !== 'undefined' && process.env?.WXT_API_BASE_URL) ||
  'https://api.yo.box'

export interface CreateClipRequest {
  attestationId: string
  url: string
  comment?: string
  force?: boolean
}

export interface CreateClipResponse {
  success: boolean
  data: {
    id: string
    attestation_id: string
    user_address: string
    url: string
    url_hash: string
    canonical_url: string
    comment: string | null
    created_at: string
    updated_at: string
  }
}

export interface ApiError {
  error: string
  message?: string
  details?: Record<string, unknown>
}

interface FeedApiResponse {
  success: boolean
  data: HybridClip[]
}

/**
 * Create a clip in the backend after creating an on-chain attestation
 *
 * @param userAddress - Ethereum address of the user
 * @param data - Clip creation data
 * @returns Promise with clip data
 */
export async function createClip(
  userAddress: string,
  data: CreateClipRequest
): Promise<CreateClipResponse> {
  const payload: Record<string, unknown> = {
    attestationId: data.attestationId,
    url: data.url
  }

  if (typeof data.comment !== 'undefined') {
    payload.comment = data.comment
  }

  if (typeof data.force !== 'undefined') {
    payload.force = data.force
  }

  const response = await fetch(`${API_BASE_URL}/v1/clips`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Address': userAddress
    },
    body: JSON.stringify(payload)
  })

  if (!response.ok) {
    const error: ApiError = await response.json()
    throw new Error(error.message || error.error || 'Failed to create clip')
  }

  return response.json()
}

interface SingleClipResponse {
  success: boolean
  data: HybridClip | null
}

export async function fetchClipByAttestationId(attestationId: string): Promise<HybridClip> {
  const params = new URLSearchParams({ attestationId, meta: 'true' })

  const response = await fetch(`${API_BASE_URL}/v1/clips?${params.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  })

  if (!response.ok) {
    throw new Error(`Failed to fetch clip: ${response.statusText}`)
  }

  const result: SingleClipResponse = await response.json()

  if (!result.success || !result.data) {
    throw new Error('Clip not found')
  }

  return result.data
}

export async function fetchFeedClips(page = 1, limit = 20, search?: string): Promise<HybridClip[]> {
  try {
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String((page - 1) * limit)
    })

    if (search && search.trim().length > 0) {
      params.set('search', search.trim())
    }

    const response = await fetch(`${API_BASE_URL}/v1/clips/feed?${params.toString()}`, {
      headers: {
        'Content-Type': 'application/json'
      }
    })

    if (!response.ok) {
      const message = `Failed to fetch feed clips: ${response.statusText}`
      console.error(message)
      throw new Error(message)
    }

    const result: FeedApiResponse = await response.json()
    if (!result.success) {
      console.error('Backend reported failure when fetching feed clips')
      throw new Error('Backend reported failure when fetching feed clips')
    }

    return result.data
  } catch (error) {
    console.error('Error fetching feed clips:', error)
    throw error instanceof Error ? error : new Error('Unknown error fetching feed clips')
  }
}

/**
 * Fetch clips by user address or ENS name
 *
 * @param uid - User identifier (address or ENS name)
 * @param page - Page number (1-based)
 * @param limit - Number of clips per page
 * @returns Promise with array of clips
 */
export async function fetchUserClips(
  uid: string,
  page = 1,
  limit = 20,
  search?: string
): Promise<HybridClip[]> {
  try {
    const isAddress = /^0x[a-fA-F0-9]{40}$/.test(uid)
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String((page - 1) * limit)
    })

    params.set(isAddress ? 'userAddress' : 'ensName', uid)

    if (search && search.length > 0) {
      params.set('search', search)
    }

    const response = await fetch(`${API_BASE_URL}/v1/clips?${params.toString()}`, {
      headers: {
        'Content-Type': 'application/json'
      }
    })

    if (!response.ok) {
      const message = `Failed to fetch user clips: ${response.statusText}`
      console.error(message)
      throw new Error(message)
    }

    const result: FeedApiResponse = await response.json()
    if (!result.success) {
      console.error('Backend reported failure when fetching user clips')
      throw new Error('Backend reported failure when fetching user clips')
    }

    return result.data
  } catch (error) {
    console.error('Error fetching user clips:', error)
    throw error instanceof Error ? error : new Error('Unknown error fetching user clips')
  }
}
