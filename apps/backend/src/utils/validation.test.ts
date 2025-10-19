import { describe, it, expect } from 'vitest';
import {
  isValidUrl,
  isSafeUrl,
  sanitizeInput,
  validateEthereumAddress,
} from './validation';

describe('URL Validation', () => {
  describe('isValidUrl', () => {
    it('should accept valid HTTP URLs', () => {
      expect(isValidUrl('http://example.com')).toBe(true);
      expect(isValidUrl('http://example.com/path')).toBe(true);
      expect(isValidUrl('http://example.com/path?query=value')).toBe(true);
    });

    it('should accept valid HTTPS URLs', () => {
      expect(isValidUrl('https://example.com')).toBe(true);
      expect(isValidUrl('https://subdomain.example.com')).toBe(true);
      expect(isValidUrl('https://example.com:8080')).toBe(true);
    });

    it('should reject invalid URLs', () => {
      expect(isValidUrl('not-a-url')).toBe(false);
      expect(isValidUrl('example.com')).toBe(false);
      expect(isValidUrl('')).toBe(false);
      expect(isValidUrl('http://')).toBe(false);
    });

    it('should reject URLs with spaces in hostname', () => {
      expect(isValidUrl('http://exam ple.com')).toBe(false);
    });
  });

  describe('isSafeUrl (SSRF Prevention)', () => {
    it('should accept safe HTTP/HTTPS URLs', () => {
      expect(isSafeUrl('https://example.com')).toBe(true);
      expect(isSafeUrl('http://example.com')).toBe(true);
      expect(isSafeUrl('https://subdomain.example.com/path')).toBe(true);
    });

    it('should reject file:// URLs', () => {
      expect(isSafeUrl('file:///etc/passwd')).toBe(false);
      expect(isSafeUrl('file://C:/Windows/System32')).toBe(false);
    });

    it('should reject ftp:// URLs', () => {
      expect(isSafeUrl('ftp://example.com')).toBe(false);
      expect(isSafeUrl('ftps://example.com')).toBe(false);
    });

    it('should reject data: URLs', () => {
      expect(isSafeUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
      expect(isSafeUrl('data:image/png;base64,iVBORw0KG...')).toBe(false);
    });

    it('should reject javascript: URLs', () => {
      expect(isSafeUrl('javascript:alert(1)')).toBe(false);
      expect(isSafeUrl('javascript:void(0)')).toBe(false);
    });

    it('should reject blob: URLs', () => {
      expect(isSafeUrl('blob:https://example.com/uuid')).toBe(false);
    });

    it('should reject localhost URLs (SSRF protection)', () => {
      expect(isSafeUrl('http://localhost:3000')).toBe(false);
      expect(isSafeUrl('http://127.0.0.1')).toBe(false);
      expect(isSafeUrl('http://0.0.0.0')).toBe(false);
    });

    it('should reject private IP ranges (SSRF protection)', () => {
      expect(isSafeUrl('http://192.168.1.1')).toBe(false);
      expect(isSafeUrl('http://10.0.0.1')).toBe(false);
      expect(isSafeUrl('http://172.16.0.1')).toBe(false);
    });

    it('should reject link-local addresses', () => {
      expect(isSafeUrl('http://169.254.169.254')).toBe(false); // AWS metadata
    });
  });
});

describe('Input Sanitization', () => {
  describe('sanitizeInput', () => {
    it('should trim whitespace', () => {
      expect(sanitizeInput('  hello  ')).toBe('hello');
      expect(sanitizeInput('\n\ntest\n\n')).toBe('test');
      expect(sanitizeInput('\t\tvalue\t\t')).toBe('value');
    });

    it('should remove null bytes', () => {
      expect(sanitizeInput('hello\x00world')).toBe('helloworld');
      expect(sanitizeInput('test\x00\x00')).toBe('test');
    });

    it('should handle empty strings', () => {
      expect(sanitizeInput('')).toBe('');
      expect(sanitizeInput('   ')).toBe('');
    });

    it('should preserve valid characters', () => {
      expect(sanitizeInput('Hello, World!')).toBe('Hello, World!');
      expect(sanitizeInput('test@example.com')).toBe('test@example.com');
      expect(sanitizeInput('123-456-7890')).toBe('123-456-7890');
    });

    it('should handle special characters safely', () => {
      expect(sanitizeInput("it's working")).toBe("it's working");
      expect(sanitizeInput('quote: "test"')).toBe('quote: "test"');
      expect(sanitizeInput('math: 2 + 2 = 4')).toBe('math: 2 + 2 = 4');
    });
  });
});

describe('Ethereum Address Validation', () => {
  describe('validateEthereumAddress', () => {
    it('should accept valid Ethereum addresses', () => {
      expect(validateEthereumAddress('0x1234567890123456789012345678901234567890')).toBe(true);
      expect(validateEthereumAddress('0xABCDEF1234567890123456789012345678901234')).toBe(true);
      expect(validateEthereumAddress('0xabcdef1234567890123456789012345678901234')).toBe(true);
    });

    it('should reject addresses without 0x prefix', () => {
      expect(validateEthereumAddress('1234567890123456789012345678901234567890')).toBe(false);
      expect(validateEthereumAddress('abcdef1234567890123456789012345678901234')).toBe(false);
    });

    it('should reject addresses with incorrect length', () => {
      expect(validateEthereumAddress('0x1234')).toBe(false);
      expect(validateEthereumAddress('0x123456789012345678901234567890123456789012')).toBe(false);
      expect(validateEthereumAddress('0x')).toBe(false);
    });

    it('should reject addresses with invalid characters', () => {
      expect(validateEthereumAddress('0x123456789012345678901234567890123456789g')).toBe(false);
      expect(validateEthereumAddress('0x12345678901234567890123456789012345678 0')).toBe(false);
      expect(validateEthereumAddress('0x1234567890123456789012345678901234567890!')).toBe(false);
    });

    it('should reject empty and null inputs', () => {
      expect(validateEthereumAddress('')).toBe(false);
      expect(validateEthereumAddress('0x')).toBe(false);
    });

    it('should handle mixed case addresses (EIP-55)', () => {
      expect(validateEthereumAddress('0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed')).toBe(true);
      expect(validateEthereumAddress('0xfB6916095ca1df60bB79Ce92cE3Ea74c37c5d359')).toBe(true);
    });
  });
});
