# Requirements Document

## Introduction

The Backend API Service is a Cloudflare Workers-based REST API built with the Hono framework and D1 database. This service provides the backend infrastructure for a decentralized bookmark management system that integrates with Ethereum Attestation Service (EAS) for on-chain bookmark storage. The API handles webhook events from EAS, enriches bookmark metadata through asynchronous processing pipelines, manages user profiles with ENS resolution, and provides endpoints for browsing bookmarks through URL entry pages and user collections.

**Business Value:**
- Enables decentralized, verifiable bookmark storage through blockchain attestations
- Provides rich metadata enrichment for better bookmark discovery and organization
- Supports social features through collections, following, and trending content
- Leverages edge computing for low-latency global access

## Requirements

### Requirement 1: EAS Webhook Integration
**Objective:** As the bookmark system, I want to receive and process EAS attestation webhooks, so that new on-chain bookmarks are captured and stored in the database for further processing.

#### Acceptance Criteria

1. WHEN the API receives a POST request to `/webhook/eas` with a valid EAS attestation payload THEN the Bookmark API SHALL validate the webhook signature and extract the attestation data.

2. WHEN a valid EAS webhook is received THEN the Bookmark API SHALL create a new bookmark record in the D1 database with the attestation ID, user address, URL, comment, and tags.

3. WHEN a bookmark is successfully created from an EAS webhook THEN the Bookmark API SHALL enqueue a metadata enrichment job to the processing queue.

4. WHEN storing a bookmark URL THEN the Bookmark API SHALL normalize the URL using domain-specific rules and generate a SHA-256 hash for consistent lookup.

5. WHEN a bookmark is created for a new URL THEN the Bookmark API SHALL create or update the corresponding URL entry record with bookmark count and timestamps.

6. IF the EAS webhook signature validation fails THEN the Bookmark API SHALL return HTTP 401 Unauthorized and log the validation failure.

7. IF a duplicate attestation ID is received THEN the Bookmark API SHALL return HTTP 409 Conflict without creating a duplicate record.

### Requirement 2: Metadata Enrichment Pipeline
**Objective:** As the bookmark system, I want to automatically fetch and extract metadata from bookmarked URLs, so that bookmarks have rich preview information (titles, descriptions, images) for better user experience.

#### Acceptance Criteria

1. WHEN a metadata enrichment job is dequeued from the processing queue THEN the Metadata Worker SHALL fetch the HTML content from the bookmark URL.

2. WHEN HTML content is successfully fetched THEN the Metadata Worker SHALL parse Open Graph tags, meta descriptions, favicons, and other metadata elements.

3. WHEN metadata is successfully extracted THEN the Metadata Worker SHALL store it in the `bookmark_metadata` table linked to the bookmark ID.

4. IF metadata fetching fails after 3 retry attempts THEN the Metadata Worker SHALL mark the job as failed and store the error message in the processing queue table.

5. WHEN metadata extraction is complete THEN the Metadata Worker SHALL enqueue a tag processing job for AI-based categorization.

6. IF a URL returns HTTP 403, 404, or 5xx errors THEN the Metadata Worker SHALL store partial metadata and mark the fetch status accordingly.

7. WHILE fetching external URLs THE Metadata Worker SHALL enforce a 10-second timeout to prevent hanging requests.

8. WHERE the fetched content exceeds 5MB in size THE Metadata Worker SHALL truncate the content and log a warning.

### Requirement 3: User Profile and ENS Management
**Objective:** As a user, I want my Ethereum address automatically resolved to my ENS name and avatar, so that my bookmarks display my human-readable identity.

#### Acceptance Criteria

1. WHEN a new user address is encountered from an EAS attestation THEN the ENS Service SHALL attempt to reverse-resolve the address to an ENS name.

2. WHEN an ENS name is successfully resolved THEN the ENS Service SHALL fetch the ENS avatar and store both in the `user_profiles` table.

3. WHEN creating or updating a user profile THEN the ENS Service SHALL record the ENS name in the `ens_history` table for audit purposes.

4. IF an ENS name has been verified more than 24 hours ago THEN the ENS Service SHALL refresh the ENS resolution on the next user interaction.

5. IF an ENS name cannot be resolved THEN the ENS Service SHALL create a user profile with only the Ethereum address and null ENS fields.

6. WHEN an ENS name changes ownership THEN the ENS Service SHALL update the user profile and record the change event in `ens_history`.

7. WHERE a user has a reputation score above 1000 THE ENS Service SHALL refresh their ENS data every hour instead of every 24 hours.

### Requirement 4: URL Entry Pages
**Objective:** As a user, I want to see all bookmarks and comments for a specific URL in one place, so that I can discover what others think about the same content.

#### Acceptance Criteria

1. WHEN a user requests GET `/api/entries/:hash` THEN the Bookmark API SHALL return the URL entry metadata including title, description, OG image, and total bookmark count.

2. WHEN a user requests GET `/api/entries/:hash/bookmarks` THEN the Bookmark API SHALL return a paginated list of bookmarks for that URL with user information and comments.

3. WHEN requesting bookmarks for a URL entry THEN the Bookmark API SHALL support sorting by newest, oldest, or user reputation score.

4. WHEN a URL entry is requested that doesn't exist THEN the Bookmark API SHALL return HTTP 404 with a message indicating no bookmarks exist for that URL.

5. WHERE multiple users bookmark the same URL THE Bookmark API SHALL aggregate them under a single URL entry using the normalized URL hash.

6. WHEN displaying bookmarks on an entry page THEN the Bookmark API SHALL include the user's ENS name, avatar, Farcaster username, and reputation score.

### Requirement 5: Collections Management
**Objective:** As a user, I want to organize my bookmarks into named collections, so that I can curate and share thematic lists of content.

#### Acceptance Criteria

1. WHEN a user creates a collection via POST `/api/collections` THEN the Bookmark API SHALL validate the collection title, slug, and description, then create a new collection record.

2. WHEN a user adds a bookmark to a collection THEN the Bookmark API SHALL create a link in `collection_bookmarks` with optional note and position fields.

3. WHEN a user requests GET `/api/collections/:user/:slug` THEN the Bookmark API SHALL return the collection metadata and all bookmarks in position order.

4. IF a collection slug already exists for that user THEN the Bookmark API SHALL return HTTP 409 Conflict.

5. WHEN a user forks a public collection THEN the Bookmark API SHALL create a new collection, copy all bookmark links, and record the fork relationship.

6. WHEN a collection is forked THEN the Bookmark API SHALL increment the source collection's fork count.

7. WHERE a collection is marked as private THE Bookmark API SHALL only allow the owner and collaborators to access it.

8. WHEN a user deletes a collection THEN the Bookmark API SHALL cascade delete all `collection_bookmarks` entries for that collection.

### Requirement 6: Trending and Discovery
**Objective:** As a user, I want to discover popular bookmarks and trending URLs, so that I can find high-quality content curated by the community.

#### Acceptance Criteria

1. WHEN a user requests GET `/api/trending` THEN the Bookmark API SHALL return URLs sorted by recent bookmark activity within the specified time range (1h, 24h, 7d, 30d).

2. WHEN calculating trending scores THEN the Bookmark API SHALL weight bookmarks from high-reputation users more heavily.

3. WHEN a URL is bookmarked THEN the Bookmark API SHALL update the `trending_score` field based on recency and user reputation.

4. WHERE a URL receives multiple bookmarks within a short timeframe THE Bookmark API SHALL boost its trending score proportionally.

5. WHEN displaying trending entries THEN the Bookmark API SHALL include aggregate data like total bookmark count and top users who bookmarked it.

### Requirement 7: Tag Processing and Categorization
**Objective:** As the bookmark system, I want to automatically extract and categorize tags from bookmark content, so that bookmarks are organized and discoverable by topic.

#### Acceptance Criteria

1. WHEN a tag processing job is dequeued THEN the Tag Processor SHALL extract keywords from the page metadata and content.

2. WHEN tags are extracted THEN the Tag Processor SHALL use Cloudflare Workers AI to categorize and suggest additional tags.

3. WHEN storing tags THEN the Tag Processor SHALL distinguish between user-provided tags (source='user'), auto-extracted tags (source='auto'), and AI-suggested tags (source='social').

4. WHEN a tag is used multiple times THEN the Tag Processor SHALL increment the tag's `usage_count` for popularity tracking.

5. IF a tag already exists in the `tags` table THEN the Tag Processor SHALL reuse the existing tag ID instead of creating a duplicate.

### Requirement 8: Authentication and Authorization
**Objective:** As a user, I want my API requests authenticated via wallet signatures or JWT tokens, so that only I can manage my bookmarks and collections.

#### Acceptance Criteria

1. WHEN a protected endpoint is accessed THEN the Auth Middleware SHALL verify the Authorization header contains a valid JWT token or wallet signature.

2. WHEN a JWT token is provided THEN the Auth Middleware SHALL verify it using the configured JWT secret and extract the user address.

3. IF authentication fails THEN the Auth Middleware SHALL return HTTP 401 Unauthorized with an appropriate error message.

4. WHEN a user attempts to modify a resource THEN the Auth Middleware SHALL verify the user address matches the resource owner.

5. WHERE a user attempts to access another user's private collection THE Bookmark API SHALL return HTTP 403 Forbidden.

6. WHEN validating Ethereum addresses THEN the Auth Middleware SHALL ensure they match the regex pattern `^0x[a-fA-F0-9]{40}$`.

### Requirement 9: Rate Limiting and Security
**Objective:** As the API service, I want to enforce rate limits and input validation, so that the system remains stable and protected from abuse.

#### Acceptance Criteria

1. WHEN a user makes API requests THEN the Rate Limit Middleware SHALL track request counts per user address in KV storage.

2. IF a user exceeds 100 requests within a 15-minute window THEN the Rate Limit Middleware SHALL return HTTP 429 Too Many Requests.

3. WHEN validating URLs THEN the Bookmark API SHALL sanitize and validate URLs to prevent SSRF attacks.

4. WHEN processing user input THEN the Bookmark API SHALL validate data using Zod schemas before database operations.

5. WHERE webhook payloads are received THE Bookmark API SHALL verify cryptographic signatures to ensure authenticity.

6. WHEN fetching external content THEN the Metadata Worker SHALL only access HTTP/HTTPS URLs and reject file://, ftp://, and other protocols.

### Requirement 10: Database Schema and Migrations
**Objective:** As a developer, I want a well-structured database schema with proper indexes and constraints, so that queries are performant and data integrity is maintained.

#### Acceptance Criteria

1. WHEN the database is initialized THEN the Migration Script SHALL create all required tables with proper column types, primary keys, and foreign keys.

2. WHEN creating tables THEN the Migration Script SHALL add indexes on frequently queried columns (user_address, url_hash, created_at).

3. WHERE foreign key relationships exist THE Migration Script SHALL define CASCADE or RESTRICT behaviors appropriately.

4. WHEN a unique constraint violation occurs THEN the D1 Database SHALL return an error that can be handled by the application.

5. WHEN timestamps are stored THEN the Database Schema SHALL use ISO 8601 format (YYYY-MM-DDTHH:MM:SS.sssZ).

### Requirement 11: API Response Format and Error Handling
**Objective:** As an API consumer, I want consistent JSON response formats and meaningful error messages, so that I can handle responses predictably.

#### Acceptance Criteria

1. WHEN an API request succeeds THEN the Bookmark API SHALL return a JSON response with appropriate HTTP status code (200, 201, 204).

2. WHEN an API request fails THEN the Bookmark API SHALL return a JSON error object with `error` and `message` fields.

3. WHERE validation errors occur THE Bookmark API SHALL return HTTP 400 Bad Request with details about invalid fields.

4. WHEN a resource is not found THEN the Bookmark API SHALL return HTTP 404 Not Found with a descriptive message.

5. IF an internal server error occurs THEN the Bookmark API SHALL return HTTP 500 Internal Server Error and log the error details.

6. WHEN returning paginated results THEN the Bookmark API SHALL include `limit`, `offset`, and `hasMore` fields in the response.

### Requirement 12: Queue-Based Job Processing
**Objective:** As the bookmark system, I want asynchronous job processing for long-running tasks, so that webhook responses are fast and metadata enrichment happens in the background.

#### Acceptance Criteria

1. WHEN a metadata enrichment job is queued THEN the Queue System SHALL deliver it to the Metadata Worker for processing.

2. WHEN processing jobs from the queue THEN the Workers SHALL support batch processing up to 10 messages at a time.

3. IF a job fails during processing THEN the Queue System SHALL implement exponential backoff retry logic with a maximum of 3 attempts.

4. WHEN a job exceeds the maximum retry count THEN the Queue System SHALL mark it as permanently failed and store the error.

5. WHERE queue processing takes longer than 30 seconds THE Queue System SHALL timeout and retry the batch.

6. WHEN jobs are created THEN the Queue System SHALL record them in the `processing_queue` table with status='pending'.

### Requirement 13: URL Normalization Service
**Objective:** As the bookmark system, I want to normalize URLs consistently, so that variations of the same URL (with/without www, trailing slashes, tracking parameters) are treated as identical.

#### Acceptance Criteria

1. WHEN a URL is submitted THEN the URL Normalization Service SHALL remove tracking parameters (utm_*, fbclid, gclid, etc.).

2. WHEN normalizing a URL THEN the URL Normalization Service SHALL apply domain-specific rules for known platforms (Twitter, YouTube, GitHub).

3. WHEN generating a URL hash THEN the URL Normalization Service SHALL use the normalized URL to ensure consistency.

4. WHEN comparing URLs THEN the URL Normalization Service SHALL treat http:// and https:// versions as equivalent.

5. WHERE trailing slashes differ THE URL Normalization Service SHALL normalize by removing trailing slashes except for root paths.

6. WHEN a URL contains query parameters THEN the URL Normalization Service SHALL sort them alphabetically for consistent hashing.

### Requirement 14: Monitoring and Observability
**Objective:** As a developer, I want to monitor API performance and errors, so that I can identify and fix issues quickly.

#### Acceptance Criteria

1. WHEN an API request is processed THEN the Logging Middleware SHALL log the request method, path, status code, and response time.

2. WHEN an error occurs THEN the Error Handler SHALL log the error message, stack trace, and request context.

3. WHERE performance metrics are tracked THE Monitoring System SHALL record average processing time, error rate, and throughput.

4. WHEN a health check is requested via GET `/health` THEN the Bookmark API SHALL return HTTP 200 with status='ok' and current timestamp.

### Requirement 15: CORS and Cross-Origin Support
**Objective:** As a frontend application, I want the API to support CORS, so that I can make requests from browser extensions and web applications.

#### Acceptance Criteria

1. WHEN a preflight OPTIONS request is received THEN the CORS Middleware SHALL return appropriate Access-Control-Allow headers.

2. WHEN API responses are sent THEN the CORS Middleware SHALL include Access-Control-Allow-Origin header with configured origins.

3. WHERE requests come from browser extensions THE CORS Middleware SHALL allow chrome-extension://* origins.

4. WHEN API endpoints require authentication THEN the CORS Middleware SHALL allow Authorization and X-User-Address headers.
