import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core'

/**
 * Core clip data
 * Stores individual clip attestations from EAS
 */
export const clips = sqliteTable('clips', {
  id: text('id').primaryKey(),
  attestationId: text('attestation_id').notNull().unique(),
  userAddress: text('user_address').notNull(),
  url: text('url').notNull(),
  urlHash: text('url_hash').notNull(),
  canonicalUrl: text('canonical_url'),
  comment: text('comment'),
  tags: text('tags'),
  createdAt: text('created_at').default("datetime('now')"),
  updatedAt: text('updated_at').default("datetime('now')")
})

/**
 * URL entries - aggregated clip data per URL with metadata
 * Stores metadata about unique URLs that have been clipped
 */
export const urlEntries = sqliteTable('url_entries', {
  id: text('id').primaryKey(),
  url: text('url').notNull().unique(),
  urlHash: text('url_hash').notNull().unique(),
  normalizedUrl: text('normalized_url').notNull(),

  // Domain reference
  domain: text('domain').notNull(),
  domainHash: text('domain_hash').notNull(),

  // Metadata
  title: text('title'),
  ogTitle: text('og_title'),
  description: text('description'),
  ogDescription: text('og_description'),
  ogImage: text('og_image'),
  favicon: text('favicon'),
  author: text('author'),
  publishedDate: text('published_date'),

  // Fetch tracking
  fetchStatus: text('fetch_status', { enum: ['pending', 'completed', 'failed'] }).default('pending'),
  lastFetchedAt: text('last_fetched_at'),

  // Aggregation data
  totalClips: integer('total_clips').default(0),
  firstClippedAt: text('first_clipped_at'),
  lastClippedAt: text('last_clipped_at')
})

/**
 * URL Domains - aggregated data per domain
 * Stores domain-level metadata and statistics
 */
export const urlDomains = sqliteTable('url_domains', {
  id: text('id').primaryKey(),
  domain: text('domain').notNull().unique(),
  domainHash: text('domain_hash').notNull().unique(),

  // Metadata
  title: text('title'),
  icon: text('icon'),
  favicon: text('favicon'),
  image: text('image'),
  description: text('description'),

  // Aggregation data
  totalClips: integer('total_clips').default(0),
  totalUrls: integer('total_urls').default(0),
  firstClippedAt: text('first_clipped_at'),
  lastClippedAt: text('last_clipped_at'),

  createdAt: text('created_at').default("datetime('now')"),
  updatedAt: text('updated_at').default("datetime('now')")
})

/**
 * User profiles
 * Stores user identity information including ENS and Farcaster data
 */
export const userProfiles = sqliteTable('user_profiles', {
  userAddress: text('user_address').primaryKey(),
  ensName: text('ens_name'),
  ensAvatar: text('ens_avatar'),
  ensLastVerified: text('ens_last_verified'),
  farcasterUsername: text('farcaster_username'),
  farcasterFid: integer('farcaster_fid'),
  avatarUrl: text('avatar_url'),
  bio: text('bio'),
  totalClips: integer('total_clips').default(0),
  reputationScore: integer('reputation_score').default(0),
  createdAt: text('created_at').default("datetime('now')"),
  updatedAt: text('updated_at').default("datetime('now')")
})

/**
 * ENS history tracking
 * Audit log of ENS name changes and verifications
 */
export const ensHistory = sqliteTable('ens_history', {
  id: integer('id', { mode: 'number' }).primaryKey({ autoIncrement: true }),
  userAddress: text('user_address')
    .notNull()
    .references(() => userProfiles.userAddress),
  ensName: text('ens_name').notNull(),
  verifiedAt: text('verified_at').default("datetime('now')"),
  blockNumber: integer('block_number'),
  eventType: text('event_type', { enum: ['resolved', 'transferred', 'expired'] })
})

/**
 * Collections
 * User-curated lists of clips
 */
export const collections = sqliteTable('collections', {
  id: text('id').primaryKey(),
  userAddress: text('user_address')
    .notNull()
    .references(() => userProfiles.userAddress),
  slug: text('slug').notNull(),
  title: text('title').notNull(),
  description: text('description'),
  coverImage: text('cover_image'),
  isPublic: integer('is_public', { mode: 'boolean' }).default(true),
  isFeatured: integer('is_featured', { mode: 'boolean' }).default(false),
  viewCount: integer('view_count').default(0),
  likeCount: integer('like_count').default(0),
  createdAt: text('created_at').default("datetime('now')"),
  updatedAt: text('updated_at').default("datetime('now')")
})

/**
 * Collection clips - many-to-many relationship
 * Links clips to collections with positioning
 */
export const collectionClips = sqliteTable('collection_clips', {
  collectionId: text('collection_id')
    .notNull()
    .references(() => collections.id, { onDelete: 'cascade' }),
  clipId: text('clip_id')
    .notNull()
    .references(() => clips.id),
  note: text('note'),
  position: integer('position'),
  addedAt: text('added_at').default("datetime('now')")
})

/**
 * User Tags
 * Per-user tag history for personalized suggestions
 */
export const userTags = sqliteTable('user_tags', {
  id: integer('id', { mode: 'number' }).primaryKey({ autoIncrement: true }),
  userAddress: text('user_address').notNull(),
  tag: text('tag').notNull(),
  usageCount: integer('usage_count').default(1),
  lastUsedAt: text('last_used_at').default("datetime('now')"),
  createdAt: text('created_at').default("datetime('now')")
})

/**
 * Tags (Deprecated - kept for backward compatibility)
 * Tag definitions with usage tracking
 */
export const tags = sqliteTable('tags', {
  id: integer('id', { mode: 'number' }).primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  category: text('category'),
  usageCount: integer('usage_count').default(0)
})

/**
 * Clip tags (Deprecated - kept for backward compatibility)
 * Many-to-many relationship - links tags to clips with source tracking
 */
export const clipTags = sqliteTable('clip_tags', {
  clipId: text('clip_id')
    .notNull()
    .references(() => clips.id),
  tagId: integer('tag_id')
    .notNull()
    .references(() => tags.id),
  source: text('source', { enum: ['user', 'auto', 'social'] }),
  confidence: real('confidence').default(1.0)
})
