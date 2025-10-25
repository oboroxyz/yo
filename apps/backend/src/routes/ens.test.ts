/**
 * ENS API Routes Tests
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import app from '../index'
import * as ensService from '../services/ens'

// Mock ENS service
vi.mock('../services/ens', () => ({
  resolveENSAddress: vi.fn(),
  resolveENS: vi.fn(),
  getENSAvatar: vi.fn()
}))

describe('ENS API Routes', () => {
  const mockEnv = {
    ETHEREUM_RPC_URL: 'https://eth-mainnet.example.com',
    ENVIRONMENT: 'test' as const,
    DB: {} as D1Database,
    KV: {} as KVNamespace,
    AI: {} as Ai,
    JWT_SECRET: {} as any,
    EAS_GRAPHQL_URL: 'https://example.com/graphql',
    CLIP_SCHEMA_ID: '0x123'
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('GET /api/ens/resolve', () => {
    it('should resolve ENS name to address', async () => {
      const mockAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
      ;(ensService.resolveENSAddress as any).mockResolvedValue(mockAddress)

      const res = await app.request('/api/ens/resolve?name=vitalik.eth', {}, mockEnv)

      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json).toEqual({
        success: true,
        data: {
          name: 'vitalik.eth',
          address: mockAddress
        }
      })
      expect(ensService.resolveENSAddress).toHaveBeenCalledWith('vitalik.eth', mockEnv.ETHEREUM_RPC_URL)
    })

    it('should return 404 when ENS name not found', async () => {
      ;(ensService.resolveENSAddress as any).mockResolvedValue(null)

      const res = await app.request('/api/ens/resolve?name=nonexistent.eth', {}, mockEnv)

      expect(res.status).toBe(404)
      const json = await res.json()
      expect(json).toEqual({
        error: 'Not Found',
        message: 'ENS name not found or failed to resolve',
        status: 404
      })
    })

    it('should return 400 when name parameter is missing', async () => {
      const res = await app.request('/api/ens/resolve', {}, mockEnv)

      expect(res.status).toBe(400)
    })

    it('should handle service errors', async () => {
      ;(ensService.resolveENSAddress as any).mockRejectedValue(new Error('RPC error'))

      const res = await app.request('/api/ens/resolve?name=vitalik.eth', {}, mockEnv)

      expect(res.status).toBe(500)
      const json = await res.json()
      expect(json).toEqual({
        error: 'Internal Server Error',
        message: 'Failed to resolve ENS name',
        status: 500
      })
    })
  })

  describe('GET /api/ens/reverse', () => {
    it('should resolve address to ENS name', async () => {
      const mockAddress = '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045'
      const mockName = 'vitalik.eth'
      ;(ensService.resolveENS as any).mockResolvedValue(mockName)

      const res = await app.request(`/api/ens/reverse?address=${mockAddress}`, {}, mockEnv)

      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json).toEqual({
        success: true,
        data: {
          address: mockAddress,
          name: mockName
        }
      })
      expect(ensService.resolveENS).toHaveBeenCalledWith(mockAddress, mockEnv.ETHEREUM_RPC_URL)
    })

    it('should return 404 when address has no ENS name', async () => {
      ;(ensService.resolveENS as any).mockResolvedValue(null)

      const res = await app.request(
        '/api/ens/reverse?address=0x0000000000000000000000000000000000000000',
        {},
        mockEnv
      )

      expect(res.status).toBe(404)
      const json = await res.json()
      expect(json).toEqual({
        error: 'Not Found',
        message: 'ENS name not found for this address',
        status: 404
      })
    })

    it('should return 400 when address format is invalid', async () => {
      const res = await app.request('/api/ens/reverse?address=invalid', {}, mockEnv)

      expect(res.status).toBe(400)
    })

    it('should return 400 when address parameter is missing', async () => {
      const res = await app.request('/api/ens/reverse', {}, mockEnv)

      expect(res.status).toBe(400)
    })
  })

  describe('GET /api/ens/avatar', () => {
    it('should fetch ENS avatar URL', async () => {
      const mockAvatarUrl = 'https://example.com/avatar.png'
      ;(ensService.getENSAvatar as any).mockResolvedValue(mockAvatarUrl)

      const res = await app.request('/api/ens/avatar?name=vitalik.eth', {}, mockEnv)

      expect(res.status).toBe(200)
      const json = await res.json()
      expect(json).toEqual({
        success: true,
        data: {
          name: 'vitalik.eth',
          avatarUrl: mockAvatarUrl
        }
      })
      expect(ensService.getENSAvatar).toHaveBeenCalledWith('vitalik.eth', mockEnv.ETHEREUM_RPC_URL)
    })

    it('should return 404 when avatar not found', async () => {
      ;(ensService.getENSAvatar as any).mockResolvedValue(null)

      const res = await app.request('/api/ens/avatar?name=noavatar.eth', {}, mockEnv)

      expect(res.status).toBe(404)
      const json = await res.json()
      expect(json).toEqual({
        error: 'Not Found',
        message: 'Avatar not found for this ENS name',
        status: 404
      })
    })

    it('should return 400 when name parameter is missing', async () => {
      const res = await app.request('/api/ens/avatar', {}, mockEnv)

      expect(res.status).toBe(400)
    })

    it('should handle service errors', async () => {
      ;(ensService.getENSAvatar as any).mockRejectedValue(new Error('RPC error'))

      const res = await app.request('/api/ens/avatar?name=vitalik.eth', {}, mockEnv)

      expect(res.status).toBe(500)
      const json = await res.json()
      expect(json).toEqual({
        error: 'Internal Server Error',
        message: 'Failed to fetch ENS avatar',
        status: 500
      })
    })
  })
})
