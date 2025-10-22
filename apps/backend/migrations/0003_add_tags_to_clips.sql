-- Migration: Add tags column to clips
-- Created: 2025-10-22
-- Description: Adds tags field to clips table for storing original tags from EAS attestation

ALTER TABLE clips ADD COLUMN tags TEXT;
