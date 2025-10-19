# Monitoring and Observability Guide - yo! Backend API

This guide covers monitoring, observability, logging, and alerting setup for the yo! Backend API on Cloudflare Workers.

## Table of Contents

- [Overview](#overview)
- [Cloudflare Dashboard](#cloudflare-dashboard)
- [Health Check Endpoint](#health-check-endpoint)
- [Logging](#logging)
- [Metrics and Analytics](#metrics-and-analytics)
- [Tracing](#tracing)
- [Error Monitoring](#error-monitoring)
- [Alerting](#alerting)
- [Performance Monitoring](#performance-monitoring)
- [Third-Party Integrations](#third-party-integrations)
- [Troubleshooting](#troubleshooting)

## Overview

The yo! Backend API includes built-in observability features:

- **Request/Response Logging**: All requests are logged with method, path, status, and response time
- **Error Tracking**: Errors are logged with stack traces and context
- **Health Checks**: Database connectivity and service health monitoring
- **Performance Metrics**: Request latency and throughput tracking
- **Distributed Tracing**: Request tracing across services (via observability config)

## Cloudflare Dashboard

### Accessing Analytics

1. Log in to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Navigate to **Workers & Pages** → Select your worker (`yo-backend`)
3. Click on **Analytics** tab

### Key Metrics Available

The Cloudflare dashboard provides:

- **Requests**: Total requests per time period
- **Success Rate**: Percentage of 2xx responses
- **Error Rate**: Percentage of 4xx/5xx responses
- **CPU Time**: Average CPU time per request
- **Duration**: Request processing time (p50, p75, p99)
- **Bandwidth**: Data transferred in/out

### Real-Time Logs

View real-time logs in the dashboard:

1. Go to **Workers & Pages** → Your worker
2. Click **Logs** tab
3. Enable **Live Logs** toggle

Or use Wrangler CLI:
```bash
# Production logs
wrangler tail

# Staging logs
wrangler tail --env staging

# Filter for errors only
wrangler tail --format json | grep '"level":"error"'
```

## Health Check Endpoint

### Endpoint Details

**URL**: `GET /health`

**Response**: `200 OK` (healthy) or `503 Service Unavailable` (unhealthy)

```json
{
  "status": "healthy",
  "timestamp": "2025-01-20T10:00:00.000Z",
  "database": "connected",
  "version": "1.0.0"
}
```

### Health Check Monitoring

#### Uptime Monitoring Services

Configure external uptime monitoring:

1. **UptimeRobot** (Free tier available)
   ```
   Monitor Type: HTTP(s)
   URL: https://yo-backend.your-account.workers.dev/health
   Interval: 5 minutes
   Alert Contact: your-email@example.com
   ```

2. **Pingdom**
   ```
   Check Type: HTTP
   URL: https://yo-backend.your-account.workers.dev/health
   Check Interval: 1 minute
   ```

3. **Better Uptime**
   ```
   Monitor Type: HTTP
   URL: https://yo-backend.your-account.workers.dev/health
   Check Interval: 30 seconds
   Alert Channels: Email, Slack, Discord
   ```

#### Health Check Alerts

Set up alerts for health check failures:

```bash
# Expected response
curl https://yo-backend.your-account.workers.dev/health

# Unhealthy response (503)
{
  "status": "unhealthy",
  "database": "disconnected"
}
```

**Alert Conditions**:
- Status code != 200
- Response time > 5 seconds
- Database status = "disconnected"
- 3 consecutive failures

## Logging

### Log Levels

The application uses standard log levels:

- **INFO**: Request/response logging, normal operations
- **WARN**: Non-critical issues (e.g., content size limits, ENS resolution failures)
- **ERROR**: Critical errors requiring attention

### Log Format

All logs include:

```json
{
  "level": "info",
  "timestamp": "2025-01-20T10:00:00.000Z",
  "message": "Request completed",
  "context": {
    "method": "GET",
    "path": "/api/bookmarks",
    "status": 200,
    "duration_ms": 45,
    "userAddress": "0x1234567890123456789012345678901234567890"
  }
}
```

### Request Logging

The `logger` middleware logs all requests:

```typescript
// src/middleware/logger.ts
console.log(`[${method}] ${url.pathname} - ${status} (${duration}ms)`);
```

**Example output**:
```
[GET] /api/bookmarks - 200 (45ms)
[POST] /webhook/eas - 201 (123ms)
[GET] /api/entries/abc123def456 - 404 (12ms)
```

### Error Logging

Errors are logged with stack traces:

```typescript
console.error('[Webhook] Processing error:', error);
console.error('[MetadataEnrichment] Failed for bookmark:', error);
```

**Example output**:
```
[Webhook] Processing error: Error: Bookmark with this attestation ID already exists
    at createBookmark (src/services/bookmark.ts:45)
    at POST /webhook/eas (src/routes/webhook.ts:61)
```

### Accessing Logs

#### Wrangler CLI (Recommended)

```bash
# Real-time logs
wrangler tail

# Filter by log level
wrangler tail | grep ERROR

# JSON format for parsing
wrangler tail --format json

# Save logs to file
wrangler tail --format json > logs.jsonl
```

#### Cloudflare Dashboard

1. Navigate to **Workers & Pages** → Your worker
2. Click **Logs** tab
3. Enable **Live Logs** or view **Historical Logs**
4. Use filters: log level, time range, search query

### Log Retention

Cloudflare Workers logs retention:

- **Live Logs**: Real-time, not stored
- **Historical Logs**: 24 hours (on paid plans)
- **Logpush**: Unlimited (requires Workers Paid plan + Logpush)

## Metrics and Analytics

### Built-in Metrics

Cloudflare provides built-in metrics:

| Metric | Description | Aggregation |
|--------|-------------|-------------|
| Requests | Total requests | Count |
| Errors | 4xx/5xx responses | Count |
| CPU Time | Worker CPU usage | Average, p50, p99 |
| Duration | Request latency | Average, p50, p99 |
| Subrequests | External requests (fetch) | Count |

### Custom Metrics

Track custom metrics using logs:

```typescript
// Example: Track metadata enrichment duration
console.log('[Metrics] Metadata enrichment completed', {
  bookmarkId: job.bookmarkId,
  duration_ms: Date.now() - startTime,
  fetch_status: 'completed'
});
```

Parse logs to extract metrics:

```bash
# Average metadata enrichment duration
wrangler tail --format json | \
  grep "Metadata enrichment completed" | \
  jq '.context.duration_ms' | \
  awk '{sum+=$1; n++} END {print "Average:", sum/n, "ms"}'
```

### Performance Targets

Based on requirements (from design document):

| Endpoint | Target Latency (p95) | Current |
|----------|---------------------|---------|
| POST /webhook/eas | < 200ms | Monitor |
| GET /api/bookmarks | < 100ms | Monitor |
| GET /api/entries/:hash | < 100ms | Monitor |
| Background metadata fetch | < 10s timeout | ✓ |

## Tracing

### Cloudflare Workers Analytics Engine

Enable observability in `wrangler.jsonc`:

```jsonc
{
  "observability": {
    "enabled": true,
    "head_sampling_rate": 1.0
  }
}
```

**Configuration**:
- `enabled`: Enable/disable tracing
- `head_sampling_rate`: Percentage of requests to trace (0.0 - 1.0)
  - `1.0` = trace all requests (100%)
  - `0.1` = trace 10% of requests
  - `0.01` = trace 1% of requests

### Trace Data

Traces include:

- Request start/end time
- Total duration
- CPU time
- Subrequest details
- Response status
- Errors and exceptions

### Viewing Traces

Access traces in Cloudflare Dashboard:

1. **Workers & Pages** → Your worker
2. **Logs** → **Traces**
3. Filter by time range, status, duration

## Error Monitoring

### Error Rate Monitoring

Monitor error rates in Cloudflare Dashboard:

1. **Analytics** → **Error Rate**
2. Set baseline: < 1% error rate
3. Alert threshold: > 5% error rate for 5 minutes

### Error Types

| Error Type | Status Code | Common Causes |
|------------|-------------|---------------|
| Validation Error | 400 | Invalid request payload |
| Authentication Error | 401 | Missing/invalid JWT token |
| Authorization Error | 403 | User not authorized for resource |
| Not Found | 404 | Resource doesn't exist |
| Conflict | 409 | Duplicate attestation ID |
| Rate Limit | 429 | Too many requests |
| Internal Error | 500 | Database error, unhandled exception |

### Error Logging Best Practices

All errors are logged with context:

```typescript
try {
  // Operation
} catch (error) {
  console.error('[Context] Error description:', error, {
    bookmarkId: job.bookmarkId,
    url: job.url,
    // Additional context
  });
  throw error; // Re-throw if needed
}
```

### Common Errors

#### Database Connection Errors

**Symptom**: Health check returns `database: "disconnected"`

**Causes**:
- D1 database not created
- Incorrect database ID in wrangler.jsonc
- D1 database quota exceeded

**Resolution**:
```bash
# Verify database binding
wrangler whoami
wrangler d1 list

# Check database connectivity
wrangler d1 execute yo-db --command "SELECT 1"
```

#### Rate Limiting Errors

**Symptom**: 429 Too Many Requests

**Causes**:
- User exceeded 100 requests per 15 minutes
- KV namespace quota exceeded

**Resolution**:
- Monitor rate limit metrics
- Adjust rate limit config if needed
- Contact users exceeding limits

#### Metadata Enrichment Failures

**Symptom**: `fetch_status: 'failed'` in bookmark_metadata

**Causes**:
- URL timeout (> 10 seconds)
- HTTP error (403, 404, 5xx)
- Invalid protocol (non-HTTP/HTTPS)
- Content size > 5MB

**Resolution**:
- Check logs for specific error
- Verify URL is accessible
- Manual retry if needed

## Alerting

### Alert Configuration

Configure alerts for critical issues:

#### 1. High Error Rate

**Condition**: Error rate > 5% for 5 minutes

**Alert Channels**: Email, Slack, PagerDuty

**Cloudflare Alert Setup**:
1. **Account Home** → **Notifications**
2. **Create Notification**
3. Select **Workers** → **Error Rate Exceeded**
4. Set threshold: 5%
5. Add delivery channels

#### 2. Health Check Failures

**Condition**: Health check returns 503 or times out

**Alert Channels**: Email, SMS, Slack

**External Monitoring Setup** (UptimeRobot):
```
Alert Contacts:
- Email: oncall@example.com
- SMS: +1-XXX-XXX-XXXX
- Slack: #alerts channel
```

#### 3. High Latency

**Condition**: p95 latency > 500ms for 5 minutes

**Alert Channels**: Email, Slack

**Monitoring**: Track via Cloudflare Analytics

#### 4. Database Issues

**Condition**: Database operations failing

**Alert Channels**: Email, PagerDuty

**Detection**:
- Health check database status
- Error logs containing "D1_ERROR"

### Alert Escalation

**Severity Levels**:

1. **Critical** (P1): Service down, database disconnected
   - Response time: < 15 minutes
   - Escalation: On-call engineer → Engineering lead

2. **High** (P2): Error rate > 10%, high latency
   - Response time: < 1 hour
   - Escalation: On-call engineer

3. **Medium** (P3): Rate limit issues, metadata failures
   - Response time: < 4 hours
   - Escalation: Engineering team

4. **Low** (P4): Warnings, non-critical issues
   - Response time: Next business day
   - Escalation: None

## Performance Monitoring

### Latency Monitoring

Track request latency in Cloudflare Dashboard:

1. **Analytics** → **Duration**
2. View p50, p75, p95, p99 percentiles
3. Compare against targets (see Performance Targets)

### Database Performance

Monitor D1 query performance:

```typescript
// Add timing logs for slow queries
const start = Date.now();
const result = await db.prepare(query).bind(...args).run();
const duration = Date.now() - start;

if (duration > 100) {
  console.warn('[DB] Slow query detected:', {
    query: query.substring(0, 100),
    duration_ms: duration
  });
}
```

### Background Job Performance

Track metadata enrichment performance:

```typescript
console.log('[MetadataEnrichment] Started for bookmark', bookmarkId);
const start = Date.now();

// ... enrichment logic ...

console.log('[MetadataEnrichment] Completed', {
  bookmarkId,
  duration_ms: Date.now() - start,
  fetch_status: 'completed'
});
```

## Third-Party Integrations

### Sentry (Error Tracking)

Install Sentry for enhanced error tracking:

```bash
npm install @sentry/browser
```

Configure in `src/index.ts`:

```typescript
import * as Sentry from '@sentry/browser';

// Initialize Sentry
if (c.env.SENTRY_DSN) {
  Sentry.init({
    dsn: c.env.SENTRY_DSN,
    environment: c.env.ENVIRONMENT,
    tracesSampleRate: 0.1,
  });
}
```

Add error capturing:

```typescript
try {
  // Operation
} catch (error) {
  Sentry.captureException(error, {
    tags: {
      endpoint: '/webhook/eas',
      userAddress: payload.attester
    }
  });
  throw error;
}
```

### Datadog (APM)

Integrate Datadog for application performance monitoring:

```bash
npm install dd-trace
```

Configure in `src/index.ts`:

```typescript
import tracer from 'dd-trace';

tracer.init({
  service: 'yo-backend',
  env: c.env.ENVIRONMENT,
  version: '1.0.0',
});
```

### Grafana Cloud (Metrics & Dashboards)

Use Cloudflare Logpush to send logs to Grafana:

1. Enable Logpush in Cloudflare Dashboard
2. Configure destination: Grafana Cloud
3. Create dashboards for key metrics

**Example Dashboard Panels**:
- Request rate (requests/min)
- Error rate (%)
- p95 latency (ms)
- Database query duration
- Metadata enrichment success rate

## Troubleshooting

### High Error Rates

**Symptoms**:
- Error rate > 5%
- Many 500 errors in logs

**Diagnosis**:
```bash
# Check recent errors
wrangler tail | grep ERROR

# View error distribution
wrangler tail --format json | \
  jq 'select(.level == "error") | .message' | \
  sort | uniq -c | sort -rn
```

**Common Causes**:
1. Database connection issues
2. Invalid environment variables
3. Unhandled exceptions in code
4. Third-party service failures (ENS RPC)

### Slow Response Times

**Symptoms**:
- p95 latency > 500ms
- Timeout errors

**Diagnosis**:
```bash
# Check slow requests
wrangler tail | grep "duration.*[5-9][0-9][0-9]ms\|duration.*[0-9][0-9][0-9][0-9]ms"

# Identify slow endpoints
wrangler tail --format json | \
  jq 'select(.context.duration_ms > 500) | {path: .context.path, duration: .context.duration_ms}' | \
  sort_by(.duration)
```

**Common Causes**:
1. Slow database queries (missing indexes)
2. External fetch timeouts (metadata enrichment)
3. Large payload processing
4. Cold starts

**Optimizations**:
- Add database indexes on frequently queried columns
- Optimize queries (reduce joins, select only needed columns)
- Enable query result caching
- Use database connection pooling

### Memory Issues

**Symptoms**:
- Worker crashes
- Out of memory errors

**Diagnosis**:
- Check CPU time in Cloudflare Analytics
- Review code for memory leaks

**Cloudflare Workers Limits**:
- Memory: 128 MB
- CPU time: 50 ms (free), 30 seconds (paid)

**Solutions**:
- Reduce payload sizes
- Stream large responses
- Paginate results
- Optimize data structures

### Rate Limiting Issues

**Symptoms**:
- Many 429 errors
- KV write failures

**Diagnosis**:
```bash
# Check rate limit logs
wrangler tail | grep "rate_limit"

# Count rate limited users
wrangler tail --format json | \
  jq 'select(.context.status == 429) | .context.userAddress' | \
  sort | uniq -c | sort -rn
```

**Solutions**:
- Adjust rate limit config (increase limit or window)
- Implement exponential backoff on client
- Contact users exceeding limits
- Add rate limit exemptions for specific users

## Next Steps

After setting up monitoring:

1. **Configure Alerts**: Set up critical alerts (health check, error rate)
2. **Create Dashboards**: Build custom dashboards for key metrics
3. **Set Baselines**: Establish normal performance baselines
4. **Review Regularly**: Weekly review of metrics and errors
5. **Iterate**: Adjust thresholds and alerts based on experience

## Resources

- [Cloudflare Workers Analytics](https://developers.cloudflare.com/workers/observability/analytics/)
- [Workers Logging](https://developers.cloudflare.com/workers/observability/logging/)
- [Cloudflare Logpush](https://developers.cloudflare.com/logs/logpush/)
- [D1 Database Metrics](https://developers.cloudflare.com/d1/observability/metrics-analytics/)
- [Wrangler Tail Command](https://developers.cloudflare.com/workers/wrangler/commands/#tail)
