import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * Core bookmark data
 * Stores individual bookmark attestations from EAS
 */
export const bookmarks = sqliteTable('bookmarks', {
  id: text('id').primaryKey(),
  attestationId: text('attestation_id').notNull().unique(),
  userAddress: text('user_address').notNull(),
  url: text('url').notNull(),
  urlHash: text('url_hash').notNull(),
  canonicalUrl: text('canonical_url'),
  comment: text('comment'),
  createdAt: text('created_at').default("datetime('now')"),
  updatedAt: text('updated_at').default("datetime('now')"),
});

/**
 * URL entries - aggregated bookmark data per URL
 * Stores metadata about unique URLs that have been bookmarked
 */
export const urlEntries = sqliteTable('url_entries', {
  id: text('id').primaryKey(),
  url: text('url').notNull().unique(),
  urlHash: text('url_hash').notNull().unique(),
  normalizedUrl: text('normalized_url').notNull(),
  totalBookmarks: integer('total_bookmarks').default(0),
  firstBookmarkedAt: text('first_bookmarked_at'),
  lastBookmarkedAt: text('last_bookmarked_at'),
});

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
  totalBookmarks: integer('total_bookmarks').default(0),
  reputationScore: integer('reputation_score').default(0),
  createdAt: text('created_at').default("datetime('now')"),
  updatedAt: text('updated_at').default("datetime('now')"),
});

/**
 * ENS history tracking
 * Audit log of ENS name changes and verifications
 */
export const ensHistory = sqliteTable('ens_history', {
  id: integer('id', { mode: 'number' }).primaryKey({ autoIncrement: true }),
  userAddress: text('user_address').notNull().references(() => userProfiles.userAddress),
  ensName: text('ens_name').notNull(),
  verifiedAt: text('verified_at').default("datetime('now')"),
  blockNumber: integer('block_number'),
  eventType: text('event_type', { enum: ['resolved', 'transferred', 'expired'] }),
});

/**
 * Collections
 * User-curated lists of bookmarks
 */
export const collections = sqliteTable('collections', {
  id: text('id').primaryKey(),
  userAddress: text('user_address').notNull().references(() => userProfiles.userAddress),
  slug: text('slug').notNull(),
  title: text('title').notNull(),
  description: text('description'),
  coverImage: text('cover_image'),
  isPublic: integer('is_public', { mode: 'boolean' }).default(true),
  isFeatured: integer('is_featured', { mode: 'boolean' }).default(false),
  viewCount: integer('view_count').default(0),
  likeCount: integer('like_count').default(0),
  createdAt: text('created_at').default("datetime('now')"),
  updatedAt: text('updated_at').default("datetime('now')"),
});

/**
 * Collection bookmarks - many-to-many relationship
 * Links bookmarks to collections with positioning
 */
export const collectionBookmarks = sqliteTable('collection_bookmarks', {
  collectionId: text('collection_id').notNull().references(() => collections.id, { onDelete: 'cascade' }),
  bookmarkId: text('bookmark_id').notNull().references(() => bookmarks.id),
  note: text('note'),
  position: integer('position'),
  addedAt: text('added_at').default("datetime('now')"),
});

/**
 * Bookmark metadata
 * Rich metadata extracted from bookmarked URLs
 */
export const bookmarkMetadata = sqliteTable('bookmark_metadata', {
  bookmarkId: text('bookmark_id').primaryKey().references(() => bookmarks.id),
  urlHash: text('url_hash'),
  title: text('title'),
  ogTitle: text('og_title'),
  description: text('description'),
  ogDescription: text('og_description'),
  ogImage: text('og_image'),
  favicon: text('favicon'),
  author: text('author'),
  publishedDate: text('published_date'),
  fetchStatus: text('fetch_status', { enum: ['pending', 'completed', 'failed'] }).default('pending'),
  lastFetchedAt: text('last_fetched_at').default("datetime('now')"),
});

/**
 * Tags
 * Tag definitions with usage tracking
 */
export const tags = sqliteTable('tags', {
  id: integer('id', { mode: 'number' }).primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  category: text('category'),
  usageCount: integer('usage_count').default(0),
});

/**
 * Bookmark tags - many-to-many relationship
 * Links tags to bookmarks with source tracking
 */
export const bookmarkTags = sqliteTable('bookmark_tags', {
  bookmarkId: text('bookmark_id').notNull().references(() => bookmarks.id),
  tagId: integer('tag_id').notNull().references(() => tags.id),
  source: text('source', { enum: ['user', 'auto', 'social'] }),
  confidence: real('confidence').default(1.0),
});

