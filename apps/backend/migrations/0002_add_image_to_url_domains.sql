-- Migration: Add image column to url_domains
-- Created: 2025-10-22
-- Description: Adds image field to url_domains table for storing domain representative images (og:image, etc.)

ALTER TABLE url_domains ADD COLUMN image TEXT;
