/**
 * EAS GraphQL Service
 *
 * Fetches attestation data from The Graph (on-chain source of truth).
 * Uses existing query patterns from @yo-box/libs.
 *
 * Design Philosophy:
 * - Generic functions for future schema types (pins, collections, etc.)
 * - Schema-specific helpers for convenience
 * - On-chain data as primary source of truth
 */

import type { Attestation, AttestationsResponse } from '@yo-box/libs/utils/queries'
import { AttestationQuery, AttestationsQuery } from '@yo-box/libs/utils/queries'
import { GraphQLClient } from 'graphql-request'

/**
 * Create GraphQL client for The Graph
 */
function createGraphQLClient(endpoint: string): GraphQLClient {
  return new GraphQLClient(endpoint, {
    headers: {
      'Content-Type': 'application/json'
    }
  })
}

/**
 * Parse decodedDataJson from attestation
 *
 * The decodedDataJson field contains stringified JSON with clip data (url, comment, tags).
 */
function parseDecodedData(
  attestation: Attestation
): Attestation & { dataJson: Record<string, string | number | boolean> | null } {
  try {
    const dataJson = attestation.decodedDataJson ? JSON.parse(attestation.decodedDataJson) : null
    return { ...attestation, dataJson }
  } catch {
    return { ...attestation, dataJson: null }
  }
}

/**
 * Get attestations by attester (user address)
 *
 * Fetches all non-revoked attestations for a specific user.
 * Used for listing user's clips.
 *
 * @param graphqlUrl - The Graph endpoint URL
 * @param schemaId - EAS schema ID for clips
 * @param attester - User's Ethereum address
 * @returns Array of attestations with parsed data
 */
export async function getAttestationsByAttester(
  graphqlUrl: string,
  schemaId: string,
  attester: string
): Promise<Array<Attestation & { dataJson: Record<string, string | number | boolean> | null }>> {
  const client = createGraphQLClient(graphqlUrl)

  const response = await client.request<AttestationsResponse>(AttestationsQuery, {
    schemaId,
    attester,
    revoked: false
  })

  return response.attestations.map(parseDecodedData)
}

/**
 * Get all attestations by schema (feed)
 *
 * Fetches all non-revoked attestations for a specific schema, ordered by creation time (newest first).
 * Used for feed page showing all users' clips.
 *
 * @param graphqlUrl - The Graph endpoint URL
 * @param schemaId - EAS schema ID for clips
 * @param limit - Number of results (default: 20, max: 100)
 * @param offset - Number of results to skip (default: 0)
 * @returns Array of attestations with parsed data
 */
export async function getAllAttestations(
  graphqlUrl: string,
  schemaId: string,
  limit = 20,
  offset = 0
): Promise<Array<Attestation & { dataJson: Record<string, string | number | boolean> | null }>> {
  const client = createGraphQLClient(graphqlUrl)

  const response = await client.request<AttestationsResponse>(AttestationsQuery, {
    schemaId,
    revoked: false,
    take: limit,
    skip: offset,
    orderByDirection: 'desc'
  })

  return response.attestations.map(parseDecodedData)
}

/**
 * Get single attestation by ID
 *
 * Fetches a specific attestation by its attestation ID.
 * Used for getting a single clip.
 *
 * @param graphqlUrl - The Graph endpoint URL
 * @param attestationId - EAS attestation ID
 * @returns Attestation with parsed data or null if not found
 */
export async function getAttestationById(
  graphqlUrl: string,
  attestationId: string
): Promise<(Attestation & { dataJson: Record<string, string | number | boolean> | null }) | null> {
  const client = createGraphQLClient(graphqlUrl)

  try {
    const response = await client.request<{ attestation: Attestation }>(AttestationQuery, {
      id: attestationId
    })

    if (!response.attestation) {
      return null
    }

    return parseDecodedData(response.attestation)
  } catch (error) {
    // If attestation not found, The Graph returns an error
    console.error('Error fetching attestation:', error)
    return null
  }
}

/**
 * Get attestations by URL
 *
 * Fetches all non-revoked attestations for a specific URL.
 * Used for listing clips for a URL.
 *
 * @param graphqlUrl - The Graph endpoint URL
 * @param schemaId - EAS schema ID for clips
 * @param url - URL to search for
 * @returns Array of attestations with parsed data
 */
export async function getAttestationsByUrl(
  graphqlUrl: string,
  schemaId: string,
  url: string
): Promise<Array<Attestation & { dataJson: Record<string, string | number | boolean> | null }>> {
  const client = createGraphQLClient(graphqlUrl)

  const response = await client.request<AttestationsResponse>(AttestationsQuery, {
    schemaId,
    url,
    revoked: false
  })

  return response.attestations.map(parseDecodedData)
}

// ============================================================================
// Generic Functions (for future schema types: pins, collections, etc.)
// ============================================================================

/**
 * Generic function to get attestations by schema
 *
 * This function is designed to work with any EAS schema type.
 * Use this when adding new schema types (pins, collections, etc.)
 *
 * @param graphqlUrl - The Graph endpoint URL
 * @param schemaId - EAS schema ID
 * @param filters - Query filters (attester, url, revoked)
 * @returns Array of attestations with parsed data
 *
 * @example
 * // For clips (current)
 * const clips = await getAttestationsBySchema(url, CLIP_SCHEMA_ID, { attester })
 *
 * // For pins (future)
 * const pins = await getAttestationsBySchema(url, PIN_SCHEMA_ID, { attester })
 */
export async function getAttestationsBySchema<T = Record<string, string | number | boolean>>(
  graphqlUrl: string,
  schemaId: string,
  filters: {
    attester?: string
    url?: string
    revoked?: boolean
  } = {}
): Promise<Array<Attestation & { dataJson: T | null }>> {
  const client = createGraphQLClient(graphqlUrl)

  const response = await client.request<AttestationsResponse>(AttestationsQuery, {
    schemaId,
    ...filters,
    revoked: filters.revoked ?? false
  })

  return response.attestations.map(parseDecodedData) as Array<Attestation & { dataJson: T | null }>
}

/**
 * Generic function to get single attestation
 *
 * Schema-agnostic version of getAttestationById.
 * Works with any attestation type.
 *
 * @param graphqlUrl - The Graph endpoint URL
 * @param attestationId - EAS attestation ID
 * @returns Attestation with parsed data or null
 *
 * @example
 * const attestation = await getAttestation(url, attestationId)
 */
export async function getAttestation<T = Record<string, string | number | boolean>>(
  graphqlUrl: string,
  attestationId: string
): Promise<(Attestation & { dataJson: T | null }) | null> {
  return getAttestationById(graphqlUrl, attestationId) as Promise<
    (Attestation & { dataJson: T | null }) | null
  >
}
