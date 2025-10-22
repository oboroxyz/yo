# API Documentation - yo! Backend API

This document provides comprehensive documentation for all API endpoints, request/response formats, authentication requirements, and error codes.

## Table of Contents

- [Base URL](#base-url)
- [Authentication](#authentication)
- [Rate Limiting](#rate-limiting)
- [Response Format](#response-format)
- [Error Codes](#error-codes)
- [Endpoints](#endpoints)
  - [Health Check](#health-check)
  - [Webhook](#webhook)
  - [Clips](#clips)
  - [Collections](#collections)
- [Examples](#examples)

## Base URL

**Production**: `https://yo-backend.your-account.workers.dev`
**Staging**: `https://yo-backend-staging.your-account.workers.dev`
**Development**: `http://localhost:8787`

## Authentication

Most endpoints require authentication using JWT tokens or Ethereum address headers.

### JWT Token Authentication

Include the JWT token in the `Authorization` header:

```http
Authorization: Bearer <your-jwt-token>
```

The JWT payload must contain:
```json
{
  "address": "0x1234567890123456789012345678901234567890",
  "exp": 1234567890
}
```

### Development: X-User-Address Header

For local development, you can use the `X-User-Address` header instead of JWT:

```http
X-User-Address: 0x1234567890123456789012345678901234567890
```

**Note**: This header is only accepted in development environments.

### Authentication Errors

| Status Code | Error                             | Description                                        |
| ----------- | --------------------------------- | -------------------------------------------------- |
| 401         | `Authentication required`         | No authentication credentials provided             |
| 401         | `Invalid JWT token`               | Token is malformed or expired                      |
| 401         | `Invalid Ethereum address format` | Address doesn't match 0x[40 hex chars] pattern     |
| 403         | `Forbidden`                       | Authenticated but not authorized for this resource |

## Rate Limiting

All `/api/*` endpoints are rate-limited to **100 requests per 15 minutes** per user address.

### Rate Limit Headers

Responses include rate limit information:

```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1705752300
```

### Rate Limit Exceeded

When rate limit is exceeded, you'll receive a `429 Too Many Requests` response:

```json
{
  "error": {
    "message": "Too many requests. Please try again later.",
    "code": 429
  }
}
```

## Response Format

### Success Response

All successful responses follow this format:

```json
{
  "data": {
    // Response data here
  },
  "pagination": {
    "limit": 50,
    "offset": 0,
    "total": 150
  }
}
```

**Note**: `pagination` is only included in list endpoints.

### Error Response

All error responses follow this format:

```json
{
  "error": {
    "message": "Description of the error",
    "code": 400,
    "details": {
      // Optional: Additional error details
    }
  }
}
```

## Error Codes

| Status Code | Error Type            | Description                                              |
| ----------- | --------------------- | -------------------------------------------------------- |
| 400         | Bad Request           | Invalid request payload or parameters                    |
| 401         | Unauthorized          | Authentication required or invalid credentials           |
| 403         | Forbidden             | Authenticated but not authorized for this resource       |
| 404         | Not Found             | Resource does not exist                                  |
| 409         | Conflict              | Resource already exists (e.g., duplicate attestation ID) |
| 422         | Unprocessable Entity  | Validation error with field-level details                |
| 429         | Too Many Requests     | Rate limit exceeded                                      |
| 500         | Internal Server Error | Server-side error occurred                               |

## Endpoints

### Health Check

#### GET /health

Check the health and connectivity of the API service.

**Authentication**: Not required

**Response**: `200 OK`

```json
{
  "status": "healthy",
  "timestamp": "2025-01-20T10:00:00.000Z",
  "database": "connected",
  "version": "1.0.0"
}
```

**Unhealthy Response**: `503 Service Unavailable`

```json
{
  "status": "unhealthy",
  "database": "disconnected"
}
```

---

#### GET /

Get basic API information.

**Authentication**: Not required

**Response**: `200 OK`

```json
{
  "name": "yo! API",
  "version": "1.0.0",
  "environment": "production"
}
```

---

### Webhook

#### POST /webhook/eas

Receive EAS (Ethereum Attestation Service) webhook events to create clips.

**Authentication**: Not required (webhook endpoint)

**Note**: This endpoint is reserved for future integration with The Graph or other indexing services. Currently, clips are created via `POST /api/clips` by the Extension after on-chain attestation.

**Request Body**:

```json
{
  "attestationId": "0xabc123...",
  "attester": "0x1234567890123456789012345678901234567890",
  "recipient": "0x0987654321098765432109876543210987654321",
  "data": {
    "url": "https://example.com/article",
    "comment": "Great article about blockchain!",
    "tags": "blockchain,ethereum,web3"
  },
  "timestamp": 1705752300
}
```

**Field Validation**:
- `attestationId`: Required, non-empty string
- `attester`: Required, valid Ethereum address (0x + 40 hex chars)
- `recipient`: Required, valid Ethereum address
- `data.url`: Required, valid HTTP/HTTPS URL
- `data.comment`: Optional, string
- `data.tags`: Optional, comma-separated string
- `timestamp`: Required, Unix timestamp (seconds)

**Response**: `201 Created`

```json
{
  "data": {
    "clipId": "cm4abc123def",
    "urlHash": "abc123def456"
  }
}
```

**Error Responses**:

**400 Bad Request** - Invalid request payload:
```json
{
  "error": {
    "message": "Validation error",
    "code": 400,
    "details": {
      "field": "data.url",
      "message": "Invalid URL format"
    }
  }
}
```

**409 Conflict** - Duplicate attestation ID:
```json
{
  "error": {
    "message": "Clip with this attestation ID already exists",
    "code": 409
  }
}
```

---

### Clips

#### POST /api/clips

Create a clip from an EAS attestation.

**Authentication**: Required (JWT or X-User-Address)

**Usage**: This endpoint is called by the Extension after creating an on-chain EAS attestation.

**Request Body**:

```json
{
  "attestationId": "0xabc123...",
  "url": "https://example.com/article",
  "comment": "Great article about blockchain!"
}
```

**Field Validation**:
- `attestationId`: Required, non-empty string (EAS attestation ID)
- `url`: Required, valid HTTP/HTTPS URL
- `comment`: Optional, string

**Response**: `201 Created`

```json
{
  "data": {
    "clipId": "cm4abc123def",
    "urlHash": "abc123def456"
  }
}
```

**Error Responses**:

**400 Bad Request** - Invalid request payload:
```json
{
  "error": {
    "message": "Invalid URL",
    "code": 400
  }
}
```

**409 Conflict** - Duplicate attestation ID:
```json
{
  "error": {
    "message": "Clip with this attestation ID already exists",
    "code": 409
  }
}
```

**Note**: Background metadata enrichment is triggered automatically after clip creation.

---

#### GET /api/clips

Get clips by user address or attestation ID.

**Data Architecture**:
- **Primary**: EAS GraphQL (on-chain attestations) - Source of Truth
- **Secondary**: Backend DB metadata - Optional enrichment
- `meta=true` (default): Returns on-chain data + backend metadata
- `meta=false`: Returns on-chain data only

**Authentication**:
- Required when using `userAddress` parameter
- Not required when using `attestationId` parameter (public)

**Query Parameters**:

| Parameter       | Type    | Required | Default | Description                                                       |
| --------------- | ------- | -------- | ------- | ----------------------------------------------------------------- |
| `userAddress`   | string  | No*      | -       | Ethereum address (0x...) - returns paginated list of user's clips |
| `attestationId` | string  | No*      | -       | EAS attestation ID - returns single clip                          |
| `limit`         | integer | No       | 20      | Number of results per page (1-100, only for userAddress)          |
| `offset`        | integer | No       | 0       | Number of results to skip (only for userAddress)                  |
| `meta`          | boolean | No       | true    | Include backend metadata enrichment (title, description, etc.)    |

\* **Either `userAddress` OR `attestationId` must be provided, but not both.**

---

**Example 1: Get single clip by attestation ID (with metadata)**

```http
GET /api/clips?attestationId=0xabc123...&meta=true
```

**Response**: `200 OK`

```json
{
  "data": {
    "attestationId": "0xabc123...",
    "attester": "0x1234567890123456789012345678901234567890",
    "url": "https://example.com/article",
    "comment": "Great article!",
    "createdAt": 1705752000,
    "revoked": false,
    "meta": {
      "title": "Example Article",
      "description": "This is an example article about blockchain",
      "image": "https://example.com/image.jpg",
      "favicon": "https://example.com/favicon.ico",
      "tags": ["blockchain", "web3", "technology"],
      "fetchStatus": "completed",
      "lastFetchedAt": "2025-01-20T10:05:00.000Z"
    }
  }
}
```

**Example 1b: Get single clip (on-chain only)**

```http
GET /api/clips?attestationId=0xabc123...&meta=false
```

**Response**: `200 OK`

```json
{
  "data": {
    "attestationId": "0xabc123...",
    "attester": "0x1234567890123456789012345678901234567890",
    "url": "https://example.com/article",
    "comment": "Great article!",
    "createdAt": 1705752000,
    "revoked": false
  }
}
```

**404 Not Found**:
```json
{
  "error": {
    "message": "Clip not found",
    "code": 404
  }
}
```

---

**Example 2: List clips for a user (with metadata)**

```http
GET /api/clips?userAddress=0x1234567890123456789012345678901234567890&limit=10&offset=0&meta=true
Authorization: Bearer <your-jwt-token>
```

**Response**: `200 OK`

```json
{
  "data": [
    {
      "attestationId": "0xabc123...",
      "attester": "0x1234567890123456789012345678901234567890",
      "url": "https://example.com/article",
      "comment": "Great article!",
      "createdAt": 1705752000,
      "revoked": false,
      "meta": {
        "title": "Example Article",
        "description": "This is an example article about blockchain",
        "image": "https://example.com/image.jpg",
        "favicon": "https://example.com/favicon.ico",
        "tags": ["blockchain", "web3"],
        "fetchStatus": "completed",
        "lastFetchedAt": "2025-01-20T10:05:00.000Z"
      }
    },
    {
      "attestationId": "0xdef456...",
      "attester": "0x1234567890123456789012345678901234567890",
      "url": "https://example.com/another-article",
      "comment": null,
      "createdAt": 1705665600,
      "revoked": false,
      "meta": {
        "title": "Another Article",
        "description": "Another interesting read",
        "image": null,
        "favicon": "https://example.com/favicon.ico",
        "tags": ["technology"],
        "fetchStatus": "completed",
        "lastFetchedAt": "2025-01-19T08:30:00.000Z"
      }
    }
  ]
}
```

**Example 2b: List clips for a user (on-chain only)**

```http
GET /api/clips?userAddress=0x1234567890123456789012345678901234567890&limit=10&offset=0&meta=false
Authorization: Bearer <your-jwt-token>
```

**Response**: `200 OK`

```json
{
  "data": [
    {
      "attestationId": "0xabc123...",
      "attester": "0x1234567890123456789012345678901234567890",
      "url": "https://example.com/article",
      "comment": "Great article!",
      "createdAt": 1705752000,
      "revoked": false
    },
    {
      "attestationId": "0xdef456...",
      "attester": "0x1234567890123456789012345678901234567890",
      "url": "https://example.com/another-article",
      "comment": null,
      "createdAt": 1705665600,
      "revoked": false
    }
  ]
}
```

---

#### GET /api/entries/:hash

Get URL entry metadata by URL hash.

**Authentication**: Not required (public endpoint)

**Path Parameters**:

| Parameter | Type   | Description                                 |
| --------- | ------ | ------------------------------------------- |
| `hash`    | string | 16-character hex hash of the normalized URL |

**Example Request**:

```http
GET /api/entries/abc123def456
```

**Response**: `200 OK`

```json
{
  "data": {
    "urlHash": "abc123def456",
    "normalizedUrl": "https://example.com/article",
    "clipCount": 15,
    "firstClippedAt": "2025-01-15T10:00:00.000Z",
    "lastClippedAt": "2025-01-20T14:30:00.000Z",
    "metadata": {
      "title": "Example Article",
      "ogTitle": "Example Article - Full Title",
      "description": "This is an example article",
      "ogImage": "https://example.com/image.jpg"
    }
  }
}
```

**404 Not Found**:
```json
{
  "error": {
    "message": "URL entry not found",
    "code": 404
  }
}
```

---

#### GET /api/entries/:hash/clips

Get all clips for a specific URL hash.

**Authentication**: Not required (public endpoint)

**Path Parameters**:

| Parameter | Type   | Description                                 |
| --------- | ------ | ------------------------------------------- |
| `hash`    | string | 16-character hex hash of the normalized URL |

**Query Parameters**:

| Parameter | Type   | Required | Default  | Description                                  |
| --------- | ------ | -------- | -------- | -------------------------------------------- |
| `sort`    | string | No       | `newest` | Sort order: `newest`, `oldest`, `reputation` |
| `limit`   | number | No       | 50       | Number of results per page (max 100)         |
| `offset`  | number | No       | 0        | Number of results to skip                    |

**Example Request**:

```http
GET /api/entries/abc123def456/clips?sort=newest&limit=20
```

**Response**: `200 OK`

```json
{
  "data": [
    {
      "id": "cm4abc123def",
      "userAddress": "0x1234567890123456789012345678901234567890",
      "comment": "Great article!",
      "createdAt": "2025-01-20T10:00:00.000Z",
      "user": {
        "address": "0x1234567890123456789012345678901234567890",
        "ensName": "vitalik.eth",
        "ensAvatar": "https://..."
      }
    }
  ],
  "pagination": {
    "limit": 20,
    "offset": 0,
    "total": 15
  }
}
```

---

### Collections

#### POST /api/collections

Create a new clip collection.

**Authentication**: Required

**Request Body**:

```json
{
  "name": "My Favorite Articles",
  "slug": "favorite-articles",
  "description": "A curated list of my favorite blockchain articles",
  "isPublic": true
}
```

**Field Validation**:
- `name`: Required, 1-200 characters
- `slug`: Required, 1-100 characters, alphanumeric + hyphens only
- `description`: Optional, max 1000 characters
- `isPublic`: Required, boolean

**Response**: `201 Created`

```json
{
  "data": {
    "id": "cm4xyz789abc",
    "name": "My Favorite Articles",
    "slug": "favorite-articles",
    "description": "A curated list of my favorite blockchain articles",
    "ownerAddress": "0x1234567890123456789012345678901234567890",
    "isPublic": true,
    "createdAt": "2025-01-20T10:00:00.000Z",
    "updatedAt": "2025-01-20T10:00:00.000Z"
  }
}
```

**409 Conflict** - Slug already exists for this user:
```json
{
  "error": {
    "message": "Collection with this slug already exists",
    "code": 409
  }
}
```

---

#### GET /api/collections/:user/:slug

Get a collection by user address and slug.

**Authentication**: Required for private collections

**Path Parameters**:

| Parameter | Type   | Description                              |
| --------- | ------ | ---------------------------------------- |
| `user`    | string | Ethereum address of the collection owner |
| `slug`    | string | Collection slug                          |

**Example Request**:

```http
GET /api/collections/0x1234567890123456789012345678901234567890/favorite-articles
```

**Response**: `200 OK`

```json
{
  "data": {
    "id": "cm4xyz789abc",
    "name": "My Favorite Articles",
    "slug": "favorite-articles",
    "description": "A curated list of my favorite blockchain articles",
    "ownerAddress": "0x1234567890123456789012345678901234567890",
    "isPublic": true,
    "clipCount": 42,
    "createdAt": "2025-01-20T10:00:00.000Z",
    "updatedAt": "2025-01-20T14:30:00.000Z",
    "clips": [
      {
        "clipId": "cm4abc123def",
        "position": 1,
        "note": "Must read for understanding Ethereum",
        "url": "https://example.com/article",
        "comment": "Great article!",
        "metadata": {
          "title": "Example Article",
          "ogImage": "https://example.com/image.jpg"
        },
        "addedAt": "2025-01-20T10:00:00.000Z"
      }
    ]
  }
}
```

**403 Forbidden** - Private collection, not authorized:
```json
{
  "error": {
    "message": "You do not have permission to access this collection",
    "code": 403
  }
}
```

**404 Not Found**:
```json
{
  "error": {
    "message": "Collection not found",
    "code": 404
  }
}
```

---

#### POST /api/collections/:id/clips

Add a clip to a collection.

**Authentication**: Required (must be collection owner or collaborator)

**Path Parameters**:

| Parameter | Type   | Description   |
| --------- | ------ | ------------- |
| `id`      | string | Collection ID |

**Request Body**:

```json
{
  "clipId": "cm4abc123def",
  "position": 1,
  "note": "Must read for understanding Ethereum"
}
```

**Field Validation**:
- `clipId`: Required, valid clip ID
- `position`: Optional, integer (auto-incremented if not provided)
- `note`: Optional, max 500 characters

**Response**: `201 Created`

```json
{
  "data": {
    "collectionId": "cm4xyz789abc",
    "clipId": "cm4abc123def",
    "position": 1,
    "note": "Must read for understanding Ethereum",
    "addedAt": "2025-01-20T10:00:00.000Z"
  }
}
```

**403 Forbidden** - Not authorized to modify collection:
```json
{
  "error": {
    "message": "You do not have permission to modify this collection",
    "code": 403
  }
}
```

---

#### DELETE /api/collections/:id

Delete a collection.

**Authentication**: Required (must be collection owner)

**Path Parameters**:

| Parameter | Type   | Description   |
| --------- | ------ | ------------- |
| `id`      | string | Collection ID |

**Example Request**:

```http
DELETE /api/collections/cm4xyz789abc
Authorization: Bearer <your-jwt-token>
```

**Response**: `204 No Content`

**403 Forbidden** - Not collection owner:
```json
{
  "error": {
    "message": "Only the collection owner can delete this collection",
    "code": 403
  }
}
```

**404 Not Found**:
```json
{
  "error": {
    "message": "Collection not found",
    "code": 404
  }
}
```

---

## Examples

### Example 1: Create a Clip via Webhook

```bash
curl -X POST https://yo-backend.your-account.workers.dev/webhook/eas \
  -H "Content-Type: application/json" \
  -d '{
    "attestationId": "0xabc123...",
    "attester": "0x1234567890123456789012345678901234567890",
    "recipient": "0x0987654321098765432109876543210987654321",
    "data": {
      "url": "https://example.com/article",
      "comment": "Great article about blockchain!",
      "tags": "blockchain,ethereum,web3"
    },
    "timestamp": 1705752300
  }'
```

### Example 2: List User Clips

```bash
curl -X GET "https://yo-backend.your-account.workers.dev/api/clips?user=0x1234567890123456789012345678901234567890&limit=10" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

### Example 3: Get URL Entry Metadata

```bash
curl -X GET https://yo-backend.your-account.workers.dev/api/entries/abc123def456
```

### Example 4: Create a Collection

```bash
curl -X POST https://yo-backend.your-account.workers.dev/api/collections \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Favorite Articles",
    "slug": "favorite-articles",
    "description": "A curated list of my favorite blockchain articles",
    "isPublic": true
  }'
```

### Example 5: Add Clip to Collection

```bash
curl -X POST https://yo-backend.your-account.workers.dev/api/collections/cm4xyz789abc/clips \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." \
  -H "Content-Type: application/json" \
  -d '{
    "clipId": "cm4abc123def",
    "position": 1,
    "note": "Must read for understanding Ethereum"
  }'
```

## Next Steps

- **OpenAPI Specification**: See [openapi.yaml](./openapi.yaml) for machine-readable API specification
- **Deployment Guide**: See [DEPLOYMENT.md](./DEPLOYMENT.md) for deployment instructions
- **Monitoring**: See [MONITORING.md](./MONITORING.md) for observability and alerting setup
