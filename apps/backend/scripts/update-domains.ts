#!/usr/bin/env bun

/**
 * Domain Metadata Enrichment Script
 *
 * Standalone script that provides information about domain metadata enrichment.
 * Domain metadata is automatically enriched by the backend's metadata-enrichment worker.
 *
 * Usage:
 *   bun run enrich-domains
 */

async function main() {
  const args = process.argv.slice(2)

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Usage: bun run enrich-domains [options]

Provides information about domain metadata enrichment.

Options:
  -h, --help    Show this help message

Note: Domain enrichment happens automatically via the metadata-enrichment worker.
    `)
    process.exit(0)
  }

  console.log('🚀 Domain Metadata Enrichment')
  console.log('')
  console.log('✅ Domains are automatically enriched when first encountered!')
  console.log('')
  console.log('How it works:')
  console.log('  1. When a clip is created for a new domain')
  console.log('  2. The metadata-enrichment worker fetches the domain homepage')
  console.log('  3. Metadata is extracted (title, description, icon, favicon, image)')
  console.log('  4. Data is stored in the url_domains table')
  console.log('')
  console.log('📝 To query domains manually:')
  console.log('')
  console.log('  wrangler d1 execute yo-db --remote \\')
  console.log('    --command "SELECT domain, title, description, icon, favicon, image')
  console.log('                FROM url_domains LIMIT 10"')
  console.log('')
  console.log('📚 Related files:')
  console.log('  - src/workers/metadata-enrichment.ts (enrichDomainMetadata function)')
  console.log('  - src/routes/clips.ts (triggers enrichment for new domains)')
  console.log('')

  process.exit(0)
}

main().catch((error) => {
  console.error('💥 Fatal error:', error)
  process.exit(1)
})
