import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CloudflareBindings, SecretsStoreBinding } from '../types/env'
import { createUserProfile, getUserProfile, recordENSHistory, updateUserProfile } from './user-profile'

describe('User Profile Service', () => {
  let mockDB: D1Database
  let _mockEnv: CloudflareBindings

  beforeEach(() => {
    mockDB = {
      prepare: vi.fn(),
      dump: vi.fn(),
      batch: vi.fn(),
      exec: vi.fn()
    } as unknown as D1Database

    // Mock Secrets Store binding
    const mockJWTSecret: SecretsStoreBinding = {
      get: vi.fn().mockResolvedValue('test-secret')
    }

    _mockEnv = {
      DB: mockDB,
      KV: {} as KVNamespace,
      AI: {} as Ai,
      JWT_SECRET: mockJWTSecret,
      ENVIRONMENT: 'development',
      EAS_GRAPHQL_URL: 'https://test.graphql.url',
      CLIP_SCHEMA_ID: '0xtest'
    }
  })

  describe('createUserProfile', () => {
    it('should create user profile with ENS data', async () => {
      const input = {
        userAddress: '0x1234567890123456789012345678901234567890',
        ensName: 'vitalik.eth',
        ensAvatar: 'https://example.com/avatar.png'
      }

      const profileStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true })
      }

      const historyStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true })
      }

      ;(mockDB.prepare as any).mockReturnValueOnce(profileStmt).mockReturnValueOnce(historyStmt)

      const result = await createUserProfile(mockDB, input)

      expect(result).toMatchObject({
        user_address: input.userAddress,
        ens_name: input.ensName,
        ens_avatar: input.ensAvatar,
        ens_last_verified: expect.any(String),
        created_at: expect.any(String)
      })

      // Verify ENS history was recorded
      expect(historyStmt.bind).toHaveBeenCalledWith(
        input.userAddress,
        input.ensName,
        expect.any(String), // verified_at
        'resolved'
      )
    })

    it('should create user profile without ENS data', async () => {
      const input = {
        userAddress: '0x1234567890123456789012345678901234567890',
        ensName: null,
        ensAvatar: null
      }

      const profileStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true })
      }

      ;(mockDB.prepare as any).mockReturnValueOnce(profileStmt)

      const result = await createUserProfile(mockDB, input)

      expect(result).toMatchObject({
        user_address: input.userAddress,
        ens_name: null,
        ens_avatar: null,
        ens_last_verified: null
      })

      // Verify only profile was created, no ENS history
      expect(mockDB.prepare).toHaveBeenCalledTimes(1)
    })

    it('should throw error for duplicate user address', async () => {
      const input = {
        userAddress: '0x1234567890123456789012345678901234567890',
        ensName: null,
        ensAvatar: null
      }

      const profileStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockRejectedValue(new Error('UNIQUE constraint failed: user_profiles.user_address'))
      }

      ;(mockDB.prepare as any).mockReturnValueOnce(profileStmt)

      await expect(createUserProfile(mockDB, input)).rejects.toThrow('User profile already exists')
    })
  })

  describe('getUserProfile', () => {
    it('should return user profile by address', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'
      const mockProfile = {
        user_address: userAddress,
        ens_name: 'test.eth',
        ens_avatar: 'https://example.com/avatar.png',
        ens_last_verified: '2025-01-01T00:00:00.000Z',
        created_at: '2025-01-01T00:00:00.000Z',
        updated_at: '2025-01-01T00:00:00.000Z'
      }

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(mockProfile)
      }

      ;(mockDB.prepare as any).mockReturnValue(stmt)

      const result = await getUserProfile(mockDB, userAddress)

      expect(result).toEqual(mockProfile)
      expect(stmt.bind).toHaveBeenCalledWith(userAddress)
    })

    it('should return null for non-existent user', async () => {
      const stmt = {
        bind: vi.fn().mockReturnThis(),
        first: vi.fn().mockResolvedValue(null)
      }

      ;(mockDB.prepare as any).mockReturnValue(stmt)

      const result = await getUserProfile(mockDB, '0x0000000000000000000000000000000000000000')

      expect(result).toBeNull()
    })
  })

  describe('updateUserProfile', () => {
    it('should update ENS name and avatar', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'
      const updates = {
        ensName: 'new-name.eth',
        ensAvatar: 'https://example.com/new-avatar.png'
      }

      const updateStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true })
      }

      const historyStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true })
      }

      ;(mockDB.prepare as any).mockReturnValueOnce(updateStmt).mockReturnValueOnce(historyStmt)

      await updateUserProfile(mockDB, userAddress, updates)

      expect(updateStmt.bind).toHaveBeenCalledWith(
        updates.ensName,
        updates.ensAvatar,
        expect.any(String), // ens_last_verified
        expect.any(String), // updated_at
        userAddress
      )

      // Verify ENS history was recorded
      expect(historyStmt.bind).toHaveBeenCalledWith(
        userAddress,
        updates.ensName,
        expect.any(String), // verified_at
        'resolved'
      )
    })

    it('should detect ENS name change and record as transferred', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'
      const updates = {
        ensName: 'different-name.eth', // Changed name indicates transfer
        ensAvatar: null,
        isNameChange: true
      }

      const updateStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true })
      }

      const historyStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true })
      }

      ;(mockDB.prepare as any).mockReturnValueOnce(updateStmt).mockReturnValueOnce(historyStmt)

      await updateUserProfile(mockDB, userAddress, updates)

      // Verify ENS history recorded as 'transferred'
      expect(historyStmt.bind).toHaveBeenCalledWith(
        userAddress,
        updates.ensName,
        expect.any(String),
        'transferred'
      )
    })

    it('should update only specified fields', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'
      const updates = {
        ensName: 'updated.eth'
        // ensAvatar not provided
      }

      const updateStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true })
      }

      const historyStmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true })
      }

      ;(mockDB.prepare as any).mockReturnValueOnce(updateStmt).mockReturnValueOnce(historyStmt)

      await updateUserProfile(mockDB, userAddress, updates)

      expect(updateStmt.bind).toHaveBeenCalled()
    })
  })

  describe('recordENSHistory', () => {
    it('should record ENS resolution event', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'
      const ensName = 'test.eth'
      const eventType = 'resolved'

      const stmt = {
        bind: vi.fn().mockReturnThis(),
        run: vi.fn().mockResolvedValue({ success: true })
      }

      ;(mockDB.prepare as any).mockReturnValue(stmt)

      await recordENSHistory(mockDB, userAddress, ensName, eventType)

      expect(stmt.bind).toHaveBeenCalledWith(
        userAddress,
        ensName,
        expect.any(String), // verified_at
        eventType
      )
    })

    it('should support different event types', async () => {
      const userAddress = '0x1234567890123456789012345678901234567890'
      const ensName = 'test.eth'

      for (const eventType of ['resolved', 'transferred', 'expired']) {
        const stmt = {
          bind: vi.fn().mockReturnThis(),
          run: vi.fn().mockResolvedValue({ success: true })
        }

        ;(mockDB.prepare as any).mockReturnValue(stmt)

        await recordENSHistory(mockDB, userAddress, ensName, eventType as any)

        expect(stmt.bind).toHaveBeenCalledWith(userAddress, ensName, expect.any(String), eventType)
      }
    })
  })
})
