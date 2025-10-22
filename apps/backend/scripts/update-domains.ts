#!/usr/bin/env bun

/**
 * Update Domains Script
 *
 * Updates domain metadata by fetching from the database and triggering metadata enrichment.
 * Can be used to refresh stale domain metadata or enrich domains that failed previously.
 *
 * Usage:
 *   bun scripts/update-domains.ts [options]
 *
 * Options:
 *   -d, --domain <domain>    Specific domain to update (e.g., "example.com")
 *   --all                    Update all domains in the database
 *   --failed                 Update only domains with failed fetch status
 *   --stale <days>           Update domains not fetched in the last N days (default: 30)
 *   --limit <n>              Maximum number of domains to update (default: 100)
 *   --api <url>              Backend API URL (default: http://localhost:8787)
 *   --dry-run                Show what would be updated without actually updating
 *   -h, --help               Show this help message
 */

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:8787'
const WRANGLER_DB = process.env.WRANGLER_DB || 'yo-db'

interface UpdateOptions {
  domain?: string
  all: boolean
  failed: boolean
  staleDays: number
  limit: number
  apiUrl: string
  dryRun: boolean
}

interface DomainInfo {
  domain: string
  domainHash: string
  title: string | null
  description: string | null
  icon: string | null
  favicon: string | null
  image: string | null
  totalClips: number
  updatedAt: string | null
}

// Parse command line arguments
function parseArgs(): UpdateOptions | null {
  const args = process.argv.slice(2)

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
Usage: bun scripts/update-domains.ts [options]

Updates domain metadata by triggering metadata enrichment.

Options:
  -d, --domain <domain>    Specific domain to update (e.g., "example.com")
  --all                    Update all domains in the database
  --failed                 Update only domains with failed fetch status
  --stale <days>           Update domains not fetched in the last N days (default: 30)
  --limit <n>              Maximum number of domains to update (default: 100)
  --api <url>              Backend API URL (default: http://localhost:8787)
  --dry-run                Show what would be updated without actually updating
  -h, --help               Show this help message

Examples:
  # Update a specific domain
  bun scripts/update-domains.ts -d example.com

  # Update all failed domains
  bun scripts/update-domains.ts --failed

  # Update domains not fetched in the last 7 days
  bun scripts/update-domains.ts --stale 7 --limit 50

  # Update all domains (careful!)
  bun scripts/update-domains.ts --all --limit 10

  # Dry run to see what would be updated
  bun scripts/update-domains.ts --stale 30 --dry-run
    `)
    return null
  }

  let domain: string | undefined
  let all = false
  let failed = false
  let staleDays = 30
  let limit = 100
  let apiUrl = API_BASE_URL
  let dryRun = false

  for (let i = 0; i < args.length; i++) {
    const arg = args[i]

    if ((arg === '-d' || arg === '--domain') && i + 1 < args.length) {
      domain = args[++i]
    } else if (arg === '--all') {
      all = true
    } else if (arg === '--failed') {
      failed = true
    } else if (arg === '--stale' && i + 1 < args.length) {
      staleDays = Number.parseInt(args[++i], 10)
    } else if (arg === '--limit' && i + 1 < args.length) {
      limit = Number.parseInt(args[++i], 10)
    } else if (arg === '--api' && i + 1 < args.length) {
      apiUrl = args[++i]
    } else if (arg === '--dry-run') {
      dryRun = true
    }
  }

  return { domain, all, failed, staleDays, limit, apiUrl, dryRun }
}

// Fetch domains from database using wrangler
async function fetchDomains(options: UpdateOptions): Promise<DomainInfo[]> {
  let query = ''

  if (options.domain) {
    // Specific domain
    query = `SELECT domain, domain_hash, title, description, icon, favicon, image, total_clips, updated_at FROM url_domains WHERE domain = '${options.domain}'`
  } else if (options.all) {
    // All domains
    query = `SELECT domain, domain_hash, title, description, icon, favicon, image, total_clips, updated_at FROM url_domains ORDER BY total_clips DESC LIMIT ${options.limit}`
  } else if (options.failed) {
    // Failed domains (no metadata)
    query = `SELECT domain, domain_hash, title, description, icon, favicon, image, total_clips, updated_at FROM url_domains WHERE title IS NULL ORDER BY total_clips DESC LIMIT ${options.limit}`
  } else {
    // Stale domains
    const staleDate = new Date()
    staleDate.setDate(staleDate.getDate() - options.staleDays)
    const staleDateStr = staleDate.toISOString()
    query = `SELECT domain, domain_hash, title, description, icon, favicon, image, total_clips, updated_at FROM url_domains WHERE updated_at < '${staleDateStr}' ORDER BY total_clips DESC LIMIT ${options.limit}`
  }

  try {
    const result = Bun.spawn(['bun', 'wrangler', 'd1', 'execute', WRANGLER_DB, '--remote', '--preview', '--command', query], {
      stdout: 'pipe',
      stderr: 'pipe'
    })

    const output = await new Response(result.stdout).text()
    const errorOutput = await new Response(result.stderr).text()

    // Wait for process to complete
    const exitCode = await result.exited

    if (exitCode !== 0) {
      console.error('❌ Failed to query database:', errorOutput)
      console.error('Exit code:', exitCode)
      console.error('Query:', query)
      throw new Error('Database query failed')
    }

    // Parse wrangler JSON output
    const jsonMatch = output.match(/\[\s*\{[\s\S]*\}\s*\]/)
    if (!jsonMatch) {
      console.error('❌ Could not parse wrangler output')
      return []
    }

    const data = JSON.parse(jsonMatch[0])
    const results = data[0]?.results || []

    return results.map((row: any) => ({
      domain: row.domain,
      domainHash: row.domain_hash,
      title: row.title,
      description: row.description,
      icon: row.icon,
      favicon: row.favicon,
      image: row.image,
      totalClips: row.total_clips,
      updatedAt: row.updated_at
    }))
  } catch (error) {
    console.error('❌ Failed to fetch domains:', error)
    throw error
  }
}

// Update a single domain metadata
async function updateDomain(
  domain: DomainInfo,
  options: UpdateOptions
): Promise<{ success: boolean; message: string }> {
  try {
    // Call backend API to trigger metadata enrichment
    const response = await fetch(`${options.apiUrl}/api/domains/${domain.domainHash}/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      }
    })

    if (response.ok) {
      return { success: true, message: `✅ Updated: ${domain.domain}` }
    }

    if (response.status === 404) {
      return { success: false, message: `⏭️  Not found: ${domain.domain}` }
    }

    const result = await response.json()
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

  console.log('🚀 Starting domain update...\n')
  console.log(`🌐 API URL: ${options.apiUrl}`)
  console.log(`📊 Limit: ${options.limit}`)
  console.log(`🏃 Dry Run: ${options.dryRun}`)
  if (options.domain) {
    console.log(`🎯 Target: ${options.domain}`)
  } else if (options.all) {
    console.log('🎯 Target: All domains')
  } else if (options.failed) {
    console.log('🎯 Target: Failed domains')
  } else {
    console.log(`🎯 Target: Stale domains (>${options.staleDays} days)`)
  }
  console.log('')

  // Fetch domains
  console.log('📡 Fetching domains from database...')
  const domains = await fetchDomains(options)
  console.log(`✅ Found ${domains.length} domains\n`)

  if (domains.length === 0) {
    console.log('ℹ️  No domains found matching criteria.')
    process.exit(0)
  }

  // Update domains
  let updatedCount = 0
  let skippedCount = 0
  let errorCount = 0

  for (const domain of domains) {
    if (options.dryRun) {
      console.log(`[DRY RUN] Would update: ${domain.domain}`)
      console.log(`  Domain Hash: ${domain.domainHash}`)
      console.log(`  Current Title: ${domain.title || '(none)'}`)
      console.log(`  Total Clips: ${domain.totalClips}`)
      console.log(`  Updated At: ${domain.updatedAt || 'never'}\n`)
      updatedCount++
      continue
    }

    const result = await updateDomain(domain, options)
    console.log(result.message)

    if (result.success) {
      updatedCount++
    } else if (result.message.includes('Not found')) {
      skippedCount++
    } else {
      errorCount++
    }

    // Add a small delay to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 200))
  }

  // Summary
  console.log(`\n${'═'.repeat(60)}`)
  console.log('📊 Update Summary')
  console.log('═'.repeat(60))
  console.log(`Total domains: ${domains.length}`)
  console.log(`✅ Updated: ${updatedCount}`)
  console.log(`⏭️  Skipped: ${skippedCount}`)
  console.log(`❌ Errors: ${errorCount}`)
  console.log('═'.repeat(60))

  process.exit(errorCount > 0 ? 1 : 0)
}

main().catch((error) => {
  console.error('💥 Fatal error:', error)
  process.exit(1)
})
