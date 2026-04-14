import { UserId } from '../../../../../src/boundedContexts/employees/domain/value-objects/user-id.vo';

describe('UserId Value Object', () => {
  describe('create', () => {
    it('should create a valid user id', () => {
      const userId = UserId.create('123e4567-e89b-12d3-a456-426614174000');
      expect(userId).toBeDefined();
      expect(userId.get()).toBe('123e4567-e89b-12d3-a456-426614174000');
    });

    it('should accept alphanumeric strings', () => {
      const userId = UserId.create('user123abc456');
      expect(userId.get()).toBe('user123abc456');
    });

    it('should accept strings with special characters like hyphens', () => {
      const userId = UserId.create('user-id-123-456');
      expect(userId.get()).toBe('user-id-123-456');
    });

    it('should accept single character', () => {
      const userId = UserId.create('1');
      expect(userId.get()).toBe('1');
    });

    it('should throw error for empty string', () => {
      expect(() => UserId.create('')).toThrow('UserId cannot be empty');
    });

    it('should throw error for whitespace only', () => {
      expect(() => UserId.create('   ')).toThrow('UserId cannot be empty');
    });

    it('should throw error for null or undefined', () => {
      expect(() => UserId.create(null as any)).toThrow();
      expect(() => UserId.create(undefined as any)).toThrow();
    });
  });

  describe('get', () => {
    it('should return the user id value', () => {
      const id = '123e4567-e89b-12d3-a456-426614174000';
      const userId = UserId.create(id);
      expect(userId.get()).toBe(id);
    });

    it('should return the id unchanged', () => {
      const id = 'my-custom-id-123';
      const userId = UserId.create(id);
      expect(userId.get()).toBe(id);
    });
  });

  describe('equals', () => {
    it('should return true for equal user ids', () => {
      const id = '123e4567-e89b-12d3-a456-426614174000';
      const userId1 = UserId.create(id);
      const userId2 = UserId.create(id);
      expect(userId1.equals(userId2)).toBe(true);
    });

    it('should return false for different user ids', () => {
      const userId1 = UserId.create('user-id-1');
      const userId2 = UserId.create('user-id-2');
      expect(userId1.equals(userId2)).toBe(false);
    });

    it('should be case-sensitive', () => {
      const userId1 = UserId.create('UserId123');
      const userId2 = UserId.create('userid123');
      expect(userId1.equals(userId2)).toBe(false);
    });

    it('should handle UUID comparison', () => {
      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      const userId1 = UserId.create(uuid);
      const userId2 = UserId.create(uuid);
      expect(userId1.equals(userId2)).toBe(true);
    });

    it('should handle numeric string comparison', () => {
      const userId1 = UserId.create('12345');
      const userId2 = UserId.create('12345');
      expect(userId1.equals(userId2)).toBe(true);
    });
  });

  describe('toString', () => {
    it('should return string representation of user id', () => {
      const id = '123e4567-e89b-12d3-a456-426614174000';
      const userId = UserId.create(id);
      expect(userId.toString()).toBe(id);
    });

    it('should be consistent with get method', () => {
      const id = 'custom-user-id';
      const userId = UserId.create(id);
      expect(userId.toString()).toBe(userId.get());
    });
  });

  describe('immutability', () => {
    it('should use private field protected by TypeScript', () => {
      const userId = UserId.create('user-123');
      expect(userId.get()).toBe('user-123');
    });
  });

  describe('typical uuid usage', () => {
    it('should support UUID v4 format', () => {
      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      const userId = UserId.create(uuid);
      expect(userId.get()).toBe(uuid);
    });

    it('should support multiple different UUIDs', () => {
      const uuids = [
        '550e8400-e29b-41d4-a716-446655440000',
        '6ba7b810-9dad-11d1-80b4-00c04fd430c8',
        'f47ac10b-58cc-4372-a567-0e02b2c3d479',
      ];

      const userIds = uuids.map((uuid) => UserId.create(uuid));
      const uniqueIds = new Set(userIds.map((id) => id.get()));

      expect(uniqueIds.size).toBe(uuids.length);
    });
  });
});
