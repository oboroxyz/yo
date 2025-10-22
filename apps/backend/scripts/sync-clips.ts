#!/usr/bin/env bun

/**
 * Sync Clips Script
 *
 * Syncs EAS attestations to the backend database.
 * This script provides instructions for syncing clips using the backend's built-in webhook system.
 *
 * Note: Direct database access from scripts is not recommended for Cloudflare D1.
 * Instead, use the backend's webhook endpoint or create clips via the API.
 *
 * Usage:
 *   bun run sync-clips --help
 */

console.log(`
╔═══════════════════════════════════════════════════════════════╗
║                       Sync Clips                              ║
╚═══════════════════════════════════════════════════════════════╝

This script has been deprecated in favor of the built-in metadata
enrichment system.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📋 How clips are synced:

1. **Automatic Sync (Recommended)**
   Clips are automatically synced when created via the extension.
   The extension creates an on-chain attestation, then calls:

   POST /api/clips
   {
     "attestationId": "0x...",
     "url": "https://example.com",
     "comment": "...",
     "tags": "web3,blockchain"
   }

2. **Manual Sync via API**
   You can manually sync a clip by calling the API directly:

   curl -X POST "http://localhost:8787/api/clips" \\
     -H "Content-Type: application/json" \\
     -H "X-User-Address: 0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb4" \\
     -d '{
       "attestationId": "0xabc...",
       "url": "https://example.com",
       "comment": "My comment",
       "tags": "web3,blockchain"
     }'

3. **Bulk Sync (Advanced)**
   For bulk syncing, you can query EAS GraphQL and sync each attestation:

   # Get attestations from EAS
   curl https://base-sepolia.easscan.org/graphql \\
     -H "Content-Type: application/json" \\
     -d '{"query": "{ attestations(where: { schemaId: { equals: \\"0x82f...\\" } }) { id, attester, decodedDataJson } }"}'

   # Then sync each via API (see example above)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔧 Environment Variables:

- CLIP_SCHEMA_ID: EAS schema ID for clips
- EAS_GRAPHQL_URL: The Graph endpoint for EAS

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📚 Related Documentation:

- Extension clip creation: apps/extension/components/ClipForm.tsx
- Backend API: apps/backend/src/routes/clips.ts
- Metadata enrichment: apps/backend/src/workers/metadata-enrichment.ts

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`)

process.exit(0)
