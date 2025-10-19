/**
 * User Profile Service
 *
 * Manages user profiles with ENS integration and reputation tracking.
 * Handles profile creation, updates, and ENS history audit trail.
 */

/**
 * User profile creation input
 */
export interface CreateUserProfileInput {
  userAddress: string;
  ensName: string | null;
  ensAvatar: string | null;
  farcasterUsername?: string;
  farcasterFid?: number;
}

/**
 * User profile update input
 */
export interface UpdateUserProfileInput {
  ensName?: string;
  ensAvatar?: string | null;
  farcasterUsername?: string;
  farcasterFid?: number;
  isNameChange?: boolean; // Indicates ENS name ownership change
}

/**
 * User profile database record
 */
export interface UserProfile {
  user_address: string;
  ens_name: string | null;
  ens_avatar: string | null;
  ens_last_verified: string | null;
  farcaster_username: string | null;
  farcaster_fid: number | null;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * ENS history event types
 */
export type ENSEventType = 'resolved' | 'transferred' | 'expired';

/**
 * Create a new user profile
 *
 * Creates user profile record and records ENS history if ENS data provided.
 *
 * @param db - D1 database instance
 * @param input - Profile creation data
 * @returns Created user profile
 * @throws Error if user already exists
 */
export async function createUserProfile(
  db: D1Database,
  input: CreateUserProfileInput
): Promise<UserProfile> {
  const now = new Date().toISOString();

  try {
    // Insert user profile
    await db
      .prepare(
        `INSERT INTO user_profiles (
          user_address, ens_name, ens_avatar, ens_last_verified,
          farcaster_username, farcaster_fid,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        input.userAddress,
        input.ensName,
        input.ensAvatar,
        input.ensName ? now : null, // Only set last_verified if ENS was resolved
        input.farcasterUsername || null,
        input.farcasterFid || null,
        now,
        now
      )
      .run();

    // Record ENS history if ENS name was resolved
    if (input.ensName) {
      await recordENSHistory(db, input.userAddress, input.ensName, 'resolved');
    }

    return {
      user_address: input.userAddress,
      ens_name: input.ensName,
      ens_avatar: input.ensAvatar,
      ens_last_verified: input.ensName ? now : null,
      farcaster_username: input.farcasterUsername || null,
      farcaster_fid: input.farcasterFid || null,
      avatar_url: null,
      bio: null,
      created_at: now,
      updated_at: now,
    };
  } catch (error) {
    // Check for duplicate user address
    if (error instanceof Error && error.message.includes('UNIQUE constraint failed: user_profiles.user_address')) {
      throw new Error('User profile already exists');
    }
    throw error;
  }
}

/**
 * Get user profile by address
 *
 * @param db - D1 database instance
 * @param userAddress - Ethereum address
 * @returns User profile or null if not found
 */
export async function getUserProfile(db: D1Database, userAddress: string): Promise<UserProfile | null> {
  const result = await db
    .prepare('SELECT * FROM user_profiles WHERE user_address = ?')
    .bind(userAddress)
    .first<UserProfile>();

  return result || null;
}

/**
 * Update user profile
 *
 * Updates ENS data and records ENS history event.
 *
 * @param db - D1 database instance
 * @param userAddress - Ethereum address
 * @param updates - Fields to update
 */
export async function updateUserProfile(
  db: D1Database,
  userAddress: string,
  updates: UpdateUserProfileInput
): Promise<void> {
  const now = new Date().toISOString();

  // Build dynamic UPDATE query based on provided fields
  const fields: string[] = [];
  const values: any[] = [];

  if (updates.ensName !== undefined) {
    fields.push('ens_name = ?');
    values.push(updates.ensName);
  }

  if (updates.ensAvatar !== undefined) {
    fields.push('ens_avatar = ?');
    values.push(updates.ensAvatar);
  }

  if (updates.farcasterUsername !== undefined) {
    fields.push('farcaster_username = ?');
    values.push(updates.farcasterUsername);
  }

  if (updates.farcasterFid !== undefined) {
    fields.push('farcaster_fid = ?');
    values.push(updates.farcasterFid);
  }

  // Always update ens_last_verified and updated_at if ENS fields changed
  if (updates.ensName !== undefined || updates.ensAvatar !== undefined) {
    fields.push('ens_last_verified = ?');
    values.push(now);
  }

  fields.push('updated_at = ?');
  values.push(now);

  // Add WHERE clause parameter
  values.push(userAddress);

  // Execute update
  await db
    .prepare(`UPDATE user_profiles SET ${fields.join(', ')} WHERE user_address = ?`)
    .bind(...values)
    .run();

  // Record ENS history if ENS name was updated
  if (updates.ensName !== undefined && updates.ensName !== null) {
    const eventType = updates.isNameChange ? 'transferred' : 'resolved';
    await recordENSHistory(db, userAddress, updates.ensName, eventType);
  }
}

/**
 * Record ENS history event
 *
 * Adds entry to ens_history table for audit trail.
 *
 * @param db - D1 database instance
 * @param userAddress - Ethereum address
 * @param ensName - ENS name
 * @param eventType - Type of ENS event
 */
export async function recordENSHistory(
  db: D1Database,
  userAddress: string,
  ensName: string,
  eventType: ENSEventType
): Promise<void> {
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO ens_history (user_address, ens_name, verified_at, event_type)
       VALUES (?, ?, ?, ?)`
    )
    .bind(userAddress, ensName, now, eventType)
    .run();
}

