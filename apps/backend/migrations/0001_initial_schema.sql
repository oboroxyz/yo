-- Migration: Initial Schema
-- Created: 2025-10-19
-- Description: Creates all tables for yo! Bookmark API

-- Core bookmark data
CREATE TABLE bookmarks (
  id TEXT PRIMARY KEY,
  attestation_id TEXT UNIQUE NOT NULL,
  user_address TEXT NOT NULL,
  url TEXT NOT NULL,
  url_hash TEXT NOT NULL,
  canonical_url TEXT,
  comment TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_bookmarks_user ON bookmarks(user_address);
CREATE INDEX idx_bookmarks_url_hash ON bookmarks(url_hash);
CREATE INDEX idx_bookmarks_created ON bookmarks(created_at DESC);

-- URL entries (aggregated bookmark data per URL)
CREATE TABLE url_entries (
  id TEXT PRIMARY KEY,
  url TEXT UNIQUE NOT NULL,
  url_hash TEXT UNIQUE NOT NULL,
  normalized_url TEXT NOT NULL,
  total_bookmarks INTEGER DEFAULT 0,
  first_bookmarked_at TEXT,
  last_bookmarked_at TEXT
);

CREATE INDEX idx_url_entries_hash ON url_entries(url_hash);

-- User profiles
CREATE TABLE user_profiles (
  user_address TEXT PRIMARY KEY,
  ens_name TEXT,
  ens_avatar TEXT,
  ens_last_verified TEXT,
  farcaster_username TEXT,
  farcaster_fid INTEGER,
  avatar_url TEXT,
  bio TEXT,
  total_bookmarks INTEGER DEFAULT 0,
  reputation_score INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_user_profiles_ens ON user_profiles(ens_name);
CREATE INDEX idx_user_profiles_fc ON user_profiles(farcaster_username);

-- ENS history tracking
CREATE TABLE ens_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_address TEXT NOT NULL,
  ens_name TEXT NOT NULL,
  verified_at TEXT DEFAULT (datetime('now')),
  block_number INTEGER,
  event_type TEXT CHECK(event_type IN ('resolved', 'transferred', 'expired')),
  FOREIGN KEY (user_address) REFERENCES user_profiles(user_address)
);

CREATE INDEX idx_ens_history_address ON ens_history(user_address, verified_at DESC);

-- Collections
CREATE TABLE collections (
  id TEXT PRIMARY KEY,
  user_address TEXT NOT NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  cover_image TEXT,
  is_public INTEGER DEFAULT 1,
  is_featured INTEGER DEFAULT 0,
  view_count INTEGER DEFAULT 0,
  like_count INTEGER DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (user_address) REFERENCES user_profiles(user_address),
  UNIQUE(user_address, slug)
);

CREATE INDEX idx_collections_public ON collections(is_public, updated_at DESC);
CREATE INDEX idx_collections_featured ON collections(is_featured, like_count DESC);

-- Collection bookmarks (many-to-many)
CREATE TABLE collection_bookmarks (
  collection_id TEXT,
  bookmark_id TEXT,
  note TEXT,
  position INTEGER,
  added_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (collection_id, bookmark_id),
  FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
  FOREIGN KEY (bookmark_id) REFERENCES bookmarks(id)
);

CREATE INDEX idx_collection_bookmarks_order ON collection_bookmarks(collection_id, position);

-- Metadata storage
CREATE TABLE bookmark_metadata (
  bookmark_id TEXT PRIMARY KEY,
  url_hash TEXT,
  title TEXT,
  og_title TEXT,
  description TEXT,
  og_description TEXT,
  og_image TEXT,
  favicon TEXT,
  author TEXT,
  published_date TEXT,
  fetch_status TEXT DEFAULT 'pending' CHECK(fetch_status IN ('pending', 'completed', 'failed')),
  last_fetched_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (bookmark_id) REFERENCES bookmarks(id)
);

-- Tags
CREATE TABLE tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  category TEXT,
  usage_count INTEGER DEFAULT 0
);

CREATE TABLE bookmark_tags (
  bookmark_id TEXT,
  tag_id INTEGER,
  source TEXT CHECK(source IN ('user', 'auto', 'social')),
  confidence REAL DEFAULT 1.0,
  PRIMARY KEY (bookmark_id, tag_id),
  FOREIGN KEY (bookmark_id) REFERENCES bookmarks(id),
  FOREIGN KEY (tag_id) REFERENCES tags(id)
);
