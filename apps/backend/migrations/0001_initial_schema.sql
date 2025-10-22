-- Migration: Initial Schema
-- Created: 2025-10-19
-- Updated: 2025-10-22
-- Description: Creates all tables for yo! API

-- Core clip data
CREATE TABLE clips (
  id TEXT PRIMARY KEY,
  attestation_id TEXT UNIQUE NOT NULL,
  user_address TEXT NOT NULL,
  url TEXT NOT NULL,
  url_hash TEXT NOT NULL,
  canonical_url TEXT,
  comment TEXT,
  tags TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_clips_user ON clips(user_address);
CREATE INDEX idx_clips_url_hash ON clips(url_hash);
CREATE INDEX idx_clips_created ON clips(created_at DESC);

-- URL entries (aggregated clip data per URL with metadata)
CREATE TABLE url_entries (
  id TEXT PRIMARY KEY,
  url TEXT UNIQUE NOT NULL,
  url_hash TEXT UNIQUE NOT NULL,
  normalized_url TEXT NOT NULL,

  -- Domain reference
  domain TEXT NOT NULL,
  domain_hash TEXT NOT NULL,

  -- Metadata
  title TEXT,
  og_title TEXT,
  description TEXT,
  og_description TEXT,
  og_image TEXT,
  favicon TEXT,
  author TEXT,
  published_date TEXT,

  -- Fetch tracking
  fetch_status TEXT DEFAULT 'pending' CHECK(fetch_status IN ('pending', 'completed', 'failed')),
  last_fetched_at TEXT,

  -- Aggregation data
  total_clips INTEGER DEFAULT 0,
  first_clipped_at TEXT,
  last_clipped_at TEXT
);

CREATE INDEX idx_url_entries_hash ON url_entries(url_hash);
CREATE INDEX idx_url_entries_domain ON url_entries(domain_hash);

-- URL Domains (aggregated data per domain)
CREATE TABLE url_domains (
  id TEXT PRIMARY KEY,
  domain TEXT UNIQUE NOT NULL,
  domain_hash TEXT UNIQUE NOT NULL,

  -- Metadata
  title TEXT,
  icon TEXT,
  favicon TEXT,
  description TEXT,
  image TEXT,

  -- Aggregation data
  total_clips INTEGER DEFAULT 0,
  total_urls INTEGER DEFAULT 0,
  first_clipped_at TEXT,
  last_clipped_at TEXT,

  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX idx_url_domains_hash ON url_domains(domain_hash);
CREATE INDEX idx_url_domains_domain ON url_domains(domain);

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
  total_clips INTEGER DEFAULT 0,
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

-- Collection clips (many-to-many)
CREATE TABLE collection_clips (
  collection_id TEXT,
  clip_id TEXT,
  note TEXT,
  position INTEGER,
  added_at TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (collection_id, clip_id),
  FOREIGN KEY (collection_id) REFERENCES collections(id) ON DELETE CASCADE,
  FOREIGN KEY (clip_id) REFERENCES clips(id)
);

CREATE INDEX idx_collection_clips_order ON collection_clips(collection_id, position);

-- User tags (per-user tag history for personalized suggestions)
CREATE TABLE user_tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_address TEXT NOT NULL,
  tag TEXT NOT NULL,
  usage_count INTEGER DEFAULT 1,
  last_used_at TEXT DEFAULT (datetime('now')),
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(user_address, tag)
);

CREATE INDEX idx_user_tags_user ON user_tags(user_address);
CREATE INDEX idx_user_tags_usage ON user_tags(user_address, usage_count DESC);
