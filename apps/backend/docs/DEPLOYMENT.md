# Deployment Guide - yo! Backend API

This guide covers the complete deployment process for the yo! Backend API on Cloudflare Workers.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Database Setup (D1)](#database-setup-d1)
- [KV Namespace Setup](#kv-namespace-setup)
- [Secrets Management](#secrets-management)
- [Deployment](#deployment)
- [Environment-Specific Deployments](#environment-specific-deployments)
- [Verification](#verification)
- [Troubleshooting](#troubleshooting)

## Prerequisites

Before deploying, ensure you have:

1. **Node.js** (v18+) and **Bun** installed
2. **Wrangler CLI** installed: `npm install -g wrangler`
3. **Cloudflare Account** with Workers enabled
4. **Authenticated with Wrangler**: `wrangler login`

## Environment Setup

### Required Environment Variables

The application requires the following environment variables:

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `ENVIRONMENT` | Runtime environment (development/staging/production) | Yes | development |
| `ETHEREUM_RPC_URL` | Ethereum mainnet RPC endpoint for ENS resolution | Yes | - |
| `JWT_SECRET` | Secret key for JWT token verification | Yes | - |

### Configuration File

The deployment configuration is defined in `wrangler.jsonc`. Key sections:

```jsonc
{
  "name": "yo-backend",
  "main": "src/index.ts",
  "compatibility_date": "2025-10-19",

  // D1 Database binding
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "yo-db",
      "database_id": "local",  // Replace for production
      "preview_database_id": "local"
    }
  ],

  // KV namespace for rate limiting
  "kv_namespaces": [
    {
      "binding": "KV",
      "id": "local",  // Replace for production
      "preview_id": "local"
    }
  ],

  // Workers AI binding
  "ai": {
    "binding": "AI"
  }
}
```

## Database Setup (D1)

### 1. Create D1 Database

Create a new D1 database for each environment:

```bash
# Production database
wrangler d1 create yo-db

# Staging database (optional)
wrangler d1 create yo-db-staging

# Development database (optional)
wrangler d1 create yo-db-dev
```

**Output example:**
```
✅ Successfully created DB 'yo-db'

[[d1_databases]]
binding = "DB"
database_name = "yo-db"
database_id = "abc123-def456-ghi789"  # Save this ID
```

### 2. Update Configuration

Update `wrangler.jsonc` with the database IDs:

```jsonc
{
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "yo-db",
      "database_id": "abc123-def456-ghi789",  // From wrangler d1 create output
      "preview_database_id": "abc123-def456-ghi789"
    }
  ]
}
```

### 3. Run Database Migrations

The database schema is defined in SQL migration files in the `migrations/` directory.

Apply migrations to your database:

```bash
# Production
wrangler d1 migrations apply yo-db

# Staging
wrangler d1 migrations apply yo-db-staging

# Development
wrangler d1 migrations apply yo-db-dev
```

### 4. Verify Database Schema

Check that the schema was applied correctly:

```bash
wrangler d1 execute yo-db --command "SELECT name FROM sqlite_master WHERE type='table';"
```

Expected tables:
- `users`
- `ens_history`
- `url_entries`
- `bookmarks`
- `bookmark_metadata`
- `tags`
- `bookmark_tags`
- `collections`
- `collection_bookmarks`
- `collection_collaborators`

## KV Namespace Setup

### 1. Create KV Namespace

Create KV namespaces for rate limiting:

```bash
# Production
wrangler kv:namespace create "RATE_LIMIT_KV"

# Staging
wrangler kv:namespace create "RATE_LIMIT_KV" --env staging

# Development
wrangler kv:namespace create "RATE_LIMIT_KV" --env dev
```

**Output example:**
```
✅ Successfully created KV namespace 'RATE_LIMIT_KV'

[[kv_namespaces]]
binding = "KV"
id = "xyz789abc123def456"  # Save this ID
```

### 2. Update Configuration

Update `wrangler.jsonc` with the KV namespace IDs:

```jsonc
{
  "kv_namespaces": [
    {
      "binding": "KV",
      "id": "xyz789abc123def456",  // From wrangler kv:namespace create output
      "preview_id": "xyz789abc123def456"
    }
  ]
}
```

## Secrets Management

**IMPORTANT**: Never commit secrets to `wrangler.jsonc` or any configuration file.

### Set Production Secrets

Use `wrangler secret put` to securely store secrets:

```bash
# JWT Secret (generate a strong random string)
wrangler secret put JWT_SECRET
# Paste your JWT secret when prompted (e.g., output of: openssl rand -base64 32)

# Ethereum RPC URL (Alchemy, Infura, or QuickNode)
wrangler secret put ETHEREUM_RPC_URL
# Example: https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
```

### List Secrets

View configured secrets (values are hidden):

```bash
wrangler secret list
```

### Delete Secrets

Remove a secret if needed:

```bash
wrangler secret delete JWT_SECRET
```

### Environment-Specific Secrets

For staging/dev environments:

```bash
# Staging
wrangler secret put JWT_SECRET --env staging
wrangler secret put ETHEREUM_RPC_URL --env staging

# Development
wrangler secret put JWT_SECRET --env dev
wrangler secret put ETHEREUM_RPC_URL --env dev
```

## Deployment

### Build and Deploy

#### Production Deployment

```bash
# Build the application
bun run build

# Deploy to production
wrangler deploy
```

#### Staging Deployment

```bash
# Deploy to staging environment
wrangler deploy --env staging
```

#### Development Deployment

```bash
# Deploy to development environment
wrangler deploy --env dev
```

### Deployment Output

After successful deployment, you'll see:

```
✨ Successfully deployed yo-backend to Cloudflare Workers
   https://yo-backend.your-account.workers.dev
```

### Custom Domains

To use a custom domain (e.g., `api.yo.xyz`):

1. Add a route in `wrangler.jsonc`:
   ```jsonc
   {
     "routes": [
       {
         "pattern": "api.yo.xyz/*",
         "zone_name": "yo.xyz"
       }
     ]
   }
   ```

2. Configure DNS in Cloudflare Dashboard:
   - Go to your domain's DNS settings
   - Add a CNAME record: `api` → `yo-backend.your-account.workers.dev`

3. Deploy with the route:
   ```bash
   wrangler deploy
   ```

## Environment-Specific Deployments

### Development Environment

For local development with remote resources:

```bash
# Start local dev server with remote bindings
wrangler dev --remote

# Or use local bindings (uses local D1 and KV)
wrangler dev
```

### Staging Environment

Add staging configuration to `wrangler.jsonc`:

```jsonc
{
  "env": {
    "staging": {
      "vars": {
        "ENVIRONMENT": "staging"
      },
      "d1_databases": [
        {
          "binding": "DB",
          "database_name": "yo-db-staging",
          "database_id": "YOUR_STAGING_DB_ID"
        }
      ],
      "kv_namespaces": [
        {
          "binding": "KV",
          "id": "YOUR_STAGING_KV_ID"
        }
      ]
    }
  }
}
```

Deploy to staging:
```bash
wrangler deploy --env staging
```

### Production Environment

Production is the default environment. Ensure all secrets and bindings are configured before deploying:

```bash
# Verify configuration
wrangler whoami
wrangler secret list

# Deploy to production
wrangler deploy
```

## Verification

### 1. Health Check

Verify the deployment is healthy:

```bash
curl https://yo-backend.your-account.workers.dev/health
```

Expected response:
```json
{
  "status": "healthy",
  "timestamp": "2025-01-20T10:00:00.000Z",
  "database": "connected",
  "version": "1.0.0"
}
```

### 2. Root Endpoint

Check the API info endpoint:

```bash
curl https://yo-backend.your-account.workers.dev/
```

Expected response:
```json
{
  "name": "yo! API",
  "version": "1.0.0",
  "environment": "production"
}
```

### 3. Database Connectivity

The health check endpoint tests database connectivity. If the database is not connected, you'll see:

```json
{
  "status": "unhealthy",
  "database": "disconnected"
}
```

### 4. Monitor Logs

View real-time logs during and after deployment:

```bash
# Production logs
wrangler tail

# Staging logs
wrangler tail --env staging

# Filter for errors only
wrangler tail --format json | grep '"level":"error"'
```

## Troubleshooting

### Common Issues

#### 1. Database Migration Errors

**Error**: `D1_ERROR: no such table: bookmarks`

**Solution**: Run migrations:
```bash
wrangler d1 migrations apply yo-db
```

#### 2. Missing Secrets

**Error**: `JWT_SECRET is not defined`

**Solution**: Set the secret:
```bash
wrangler secret put JWT_SECRET
```

#### 3. KV Namespace Not Found

**Error**: `KV namespace with id 'local' not found`

**Solution**: Create and configure KV namespace:
```bash
wrangler kv:namespace create "RATE_LIMIT_KV"
# Update wrangler.jsonc with the returned ID
```

#### 4. ENS Resolution Failures

**Error**: `Failed to resolve ENS name`

**Solution**: Verify Ethereum RPC URL is set and valid:
```bash
# Check secret is set
wrangler secret list

# Test RPC endpoint manually
curl -X POST YOUR_RPC_URL \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

#### 5. Rate Limiting Not Working

**Error**: Rate limits not enforced

**Solution**:
1. Verify KV namespace is bound correctly in `wrangler.jsonc`
2. Check that authentication middleware is setting `userAddress` in context
3. Review rate limit middleware logs:
   ```bash
   wrangler tail | grep "rate_limit"
   ```

#### 6. CORS Errors

**Error**: `CORS policy: No 'Access-Control-Allow-Origin' header`

**Solution**: CORS middleware is already configured. Check that:
1. The request includes proper `Origin` header
2. Browser extensions use `chrome-extension://` origin pattern
3. CORS middleware is applied globally in `src/index.ts`

### Rollback

If a deployment causes issues, rollback to the previous version:

```bash
# View deployment history
wrangler deployments list

# Rollback to a specific deployment
wrangler rollback [DEPLOYMENT_ID]
```

### Debug Mode

Enable verbose logging for debugging:

```bash
# Local development with debug logs
WRANGLER_LOG=debug wrangler dev

# Deployment with verbose output
wrangler deploy --verbose
```

## Next Steps

After successful deployment:

1. **Configure Monitoring**: See [MONITORING.md](./MONITORING.md) for observability setup
2. **API Documentation**: Review [API.md](./API.md) for endpoint documentation
3. **Performance Testing**: Run load tests (see Task 18 in tasks.md)
4. **Set Up Alerts**: Configure error and performance alerts in Cloudflare Dashboard

## Resources

- [Cloudflare Workers Documentation](https://developers.cloudflare.com/workers/)
- [D1 Database Documentation](https://developers.cloudflare.com/d1/)
- [Workers KV Documentation](https://developers.cloudflare.com/kv/)
- [Wrangler CLI Documentation](https://developers.cloudflare.com/workers/wrangler/)
- [Workers AI Documentation](https://developers.cloudflare.com/workers-ai/)
