/**
 * Backend API Client
 *
 * Handles communication with the yo! backend API
 */

// Support both browser (import.meta.env) and Node.js (process.env) contexts
const API_BASE_URL =
  (typeof import.meta !== 'undefined' && import.meta.env?.WXT_API_URL) ||
  (typeof process !== 'undefined' && process.env?.WXT_API_URL) ||
  'http://localhost:8787'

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
  const response = await fetch(`${API_BASE_URL}/api/clips`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Address': userAddress
    },
    body: JSON.stringify(data)
  })

  if (!response.ok) {
    const error: ApiError = await response.json()
    throw new Error(error.message || error.error || 'Failed to create clip')
  }

  return response.json()
}
