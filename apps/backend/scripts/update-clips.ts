#!/usr/bin/env bun

/**
 * Sync Clips Script
 *
 * Syncs EAS attestations to the backend database by calling the API.
 * This script queries EAS GraphQL for attestations and creates clips via the backend API.
 *
 * Usage:
 *   bun scripts/sync-clips.ts -a <address> [options]
 *
 * Options:
 *   -a, --address <address>  User address to sync clips for (required)
 *   --api <url>              Backend API URL (default: http://localhost:8787)
 *   --limit <n>              Maximum number of clips to sync (default: 100)
 *   -f, --force              Force update existing clips
 *   --dry-run                Show what would be synced without actually syncing
 *   -h, --help               Show this help message
 */

import { type Attestation, AttestationsQuery } from '@yo-box/libs/utils/queries'
import { GraphQLClient, } from 'graphql-request'

// Configuration
const EAS_GRAPHQL_URL = process.env.EAS_GRAPHQL_URL || 'https://base-sepolia.easscan.org/graphql'
const CLIP_SCHEMA_ID = process.env.CLIP_SCHEMA_ID || '0x82f0c11a0ce7f9202213b65d62e78f49334263a71275d23f16ea5b806a6e8438'
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:8787'

interface ClipData {
  url: string
  comment?: string
  tags?: string
}

interface SyncOptions {
  userAddress: string
  apiUrl: string
  limit: number
  force: boolean
  dryRun: boolean
}

// Parse command line arguments
function parseArgs(): SyncOptions | null {
  const args = process.argv.slice(2)

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Usage: bun scripts/sync-clips.ts -a <address> [options]

Syncs EAS attestations to the backend database.

Options:
  -a, --address <address>  User address to sync clips for (required)
  --api <url>              Backend API URL (default: http://localhost:8787)
  --limit <n>              Maximum number of clips to sync (default: 100)
  -f, --force              Force update existing clips
  --dry-run                Show what would be synced without actually syncing
  -h, --help               Show this help message

Examples:
  # Sync clips for a user
  bun scripts/sync-clips.ts -a 0xaf6fd23258ae7f7eec364a3df58ea85f589b94f08c05a7a329743a2a14ce446f

  # Dry run to see what would be synced
  bun scripts/sync-clips.ts -a 0xaf6fd23258ae7f7eec364a3df58ea85f589b94f08c05a7a329743a2a14ce446f --dry-run

  # Force update existing clips
  bun scripts/sync-clips.ts -a 0xaf6fd23258ae7f7eec364a3df58ea85f589b94f08c05a7a329743a2a14ce446f --force

  # Sync to production API
  bun scripts/sync-clips.ts -a 0xaf6fd23258ae7f7eec364a3df58ea85f589b94f08c05a7a329743a2a14ce446f --api https://api.yo.oboro.xyz

  # Limit to 10 clips
  bun scripts/sync-clips.ts -a 0xaf6fd23258ae7f7eec364a3df58ea85f589b94f08c05a7a329743a2a14ce446f --limit 10
    `)
    return null
  }

  let userAddress = ''
  let apiUrl = API_BASE_URL
  let limit = 100
  let force = false
  let dryRun = false

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]

    if ((arg === '-a' || arg === '--address') && i + 1 < args.length) {
      userAddress = args[++i]
    } else if (arg === '--api' && i + 1 < args.length) {
      apiUrl = args[++i]
    } else if (arg === '--limit' && i + 1 < args.length) {
      limit = Number.parseInt(args[++i], 10)
    } else if (arg === '-f' || arg === '--force') {
      force = true
    } else if (arg === '--dry-run') {
      dryRun = true
    }
  }

  if (!userAddress) {
    console.error('❌ Error: User address is required. Use -a or --address option.')
    console.log('Run with --help for usage information.')
    process.exit(1)
  }

  if (!userAddress.startsWith('0x') || userAddress.length !== 42) {
    console.error('❌ Error: Invalid user address format. Expected Ethereum address (0x + 40 hex chars).')
    process.exit(1)
  }

  return { userAddress, apiUrl, limit, force, dryRun }
}

// Fetch attestations from EAS GraphQL
async function fetchAttestations(userAddress: string, limit: number): Promise<Attestation[]> {
  const client = new GraphQLClient(EAS_GRAPHQL_URL)

  const variables = {
    schemaId: CLIP_SCHEMA_ID,
    attester: userAddress,
    limit
  }

  try {
    const data = await client.request<{ attestations: Attestation[] }>(AttestationsQuery, variables)
    return data.attestations
  } catch (error) {
    console.error('❌ Failed to fetch attestations from EAS:', error)
    throw error
  }
}

// Parse attestation data
function parseAttestation(attestation: Attestation): ClipData | null {
  try {
    const data = JSON.parse(attestation.decodedDataJson)

    // Extract fields from the decoded data array
    const urlField = data.find((field: { name: string; value: { value: string } }) => field.name === 'url')
    const commentField = data.find(
      (field: { name: string; value: { value: string } }) => field.name === 'comment'
    )
    const tagsField = data.find((field: { name: string; value: { value: string } }) => field.name === 'tags')

    if (!urlField?.value?.value) {
      console.warn(`⚠️  Skipping attestation ${attestation.id}: No URL found`)
      return null
    }

    return {
      url: urlField.value.value,
      comment: commentField?.value?.value || undefined,
      tags: tagsField?.value?.value || undefined
    }
  } catch (error) {
    console.error(`❌ Failed to parse attestation ${attestation.id}:`, error)
    return null
  }
}

// Sync a single clip to the backend
async function syncClip(
  attestation: Attestation,
  clipData: ClipData,
  options: SyncOptions
): Promise<{ success: boolean; message: string }> {
  const { userAddress, apiUrl, force } = options

  try {
    const response = await fetch(`${apiUrl}/api/clips`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Address': userAddress
      },
      body: JSON.stringify({
        attestationId: attestation.id,
        url: clipData.url,
        comment: clipData.comment,
        tags: clipData.tags,
        force
      })
    })

    const result = await response.json()

    if (response.ok) {
      return { success: true, message: `✅ Synced: ${clipData.url}` }
    }

    // Handle specific error cases
    if (response.status === 409) {
      return { success: false, message: `⏭️  Already exists: ${clipData.url}` }
    }

    return { success: false, message: `❌ Failed: ${result.error || 'Unknown error'}` }
  } catch (error) {
    return { success: false, message: `❌ Network error: ${error}` }
  }
}

// Main function
async function main() {
  const options = parseArgs()

  if (!options) {
    process.exit(0)
  }

  console.log('🚀 Starting clip sync...\n')
  console.log(`📍 User Address: ${options.userAddress}`)
  console.log(`🌐 API URL: ${options.apiUrl}`)
  console.log(`📊 Limit: ${options.limit}`)
  console.log(`🔄 Force Update: ${options.force}`)
  console.log(`🏃 Dry Run: ${options.dryRun}\n`)

  // Fetch attestations
  console.log('📡 Fetching attestations from EAS...')
  const attestations = await fetchAttestations(options.userAddress, options.limit)
  console.log(`✅ Found ${attestations.length} attestations\n`)

  if (attestations.length === 0) {
    console.log('ℹ️  No attestations found for this address.')
    process.exit(0)
  }

  // Parse and sync clips
  let syncedCount = 0
  let skippedCount = 0
  let errorCount = 0

  for (const attestation of attestations) {
    const clipData = parseAttestation(attestation)

    if (!clipData) {
      skippedCount++
      continue
    }

    if (options.dryRun) {
      console.log(`[DRY RUN] Would sync: ${clipData.url}`)
      console.log(`  Attestation: ${attestation.id}`)
      console.log(`  Comment: ${clipData.comment || '(none)'}`)
      console.log(`  Tags: ${clipData.tags || '(none)'}\n`)
      syncedCount++
      continue
    }

    const result = await syncClip(attestation, clipData, options)
    console.log(result.message)

    if (result.success) {
      syncedCount++
    } else if (result.message.includes('Already exists')) {
      skippedCount++
    } else {
      errorCount++
    }

    // Add a small delay to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 100))
  }

  // Summary
  console.log(`\n${'═'.repeat(60)}`)
  console.log('📊 Sync Summary')
  console.log('═'.repeat(60))
  console.log(`Total attestations: ${attestations.length}`)
  console.log(`✅ Synced: ${syncedCount}`)
  console.log(`⏭️  Skipped: ${skippedCount}`)
  console.log(`❌ Errors: ${errorCount}`)
  console.log('═'.repeat(60))

  process.exit(errorCount > 0 ? 1 : 0)
}

main().catch((error) => {
  console.error('💥 Fatal error:', error)
  process.exit(1)
})
