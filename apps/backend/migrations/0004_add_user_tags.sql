-- Migration: Add user_tags table
-- Created: 2025-10-22
-- Description: Adds user_tags table for per-user tag history and suggestions

-- Create user_tags table for personalized tag suggestions
CREATE TABLE user_tags (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_address TEXT NOT NULL,
  tag TEXT NOT NULL,
  usage_count INTEGER DEFAULT 1,
  last_used_at TEXT DEFAULT (datetime('now')),
  created_at TEXT DEFAULT (datetime('now')),
  UNIQUE(user_address, tag)
);

-- Index for fast user tag lookups
CREATE INDEX idx_user_tags_user ON user_tags(user_address);

-- Index for sorting by usage frequency
CREATE INDEX idx_user_tags_usage ON user_tags(user_address, usage_count DESC);

-- Note: Existing tags and clip_tags tables are kept for backward compatibility
-- but will no longer be actively populated by new clips
