import { FullName } from '../../../../../src/boundedContexts/employees/domain/value-objects/full-name.vo';

describe('FullName Value Object', () => {
  describe('create', () => {
    it('should create a valid full name', () => {
      const fullName = FullName.create('John', 'Doe');
      expect(fullName).toBeDefined();
      expect(fullName.full).toBe('John Doe');
    });

    it('should trim whitespace from first and last names', () => {
      const fullName = FullName.create('  John  ', '  Doe  ');
      expect(fullName.getFirstName()).toBe('John');
      expect(fullName.getLastName()).toBe('Doe');
    });

    it('should throw error when first name is empty', () => {
      expect(() => FullName.create('', 'Doe')).toThrow(
        'First and last name cannot be empty',
      );
    });

    it('should throw error when last name is empty', () => {
      expect(() => FullName.create('John', '')).toThrow(
        'First and last name cannot be empty',
      );
    });

    it('should throw error when both names are empty', () => {
      expect(() => FullName.create('', '')).toThrow(
        'First and last name cannot be empty',
      );
    });

    it('should throw error when names are only whitespace', () => {
      expect(() => FullName.create('   ', '   ')).toThrow(
        'First and last name cannot be empty',
      );
    });

    it('should throw error when first name exceeds 100 characters', () => {
      const longName = 'a'.repeat(101);
      expect(() => FullName.create(longName, 'Doe')).toThrow(
        'Name length cannot exceed 100 characters',
      );
    });

    it('should throw error when last name exceeds 100 characters', () => {
      const longName = 'b'.repeat(101);
      expect(() => FullName.create('John', longName)).toThrow(
        'Name length cannot exceed 100 characters',
      );
    });

    it('should accept names with exactly 100 characters', () => {
      const maxName = 'a'.repeat(100);
      const fullName = FullName.create(maxName, 'Doe');
      expect(fullName).toBeDefined();
      expect(fullName.getFirstName()).toBe(maxName);
    });

    it('should accept names with special characters', () => {
      const fullName = FullName.create("O'Brien", 'García-López');
      expect(fullName.getFirstName()).toBe("O'Brien");
      expect(fullName.getLastName()).toBe('García-López');
    });

    it('should accept single character names', () => {
      const fullName = FullName.create('A', 'B');
      expect(fullName.getFirstName()).toBe('A');
      expect(fullName.getLastName()).toBe('B');
    });
  });

  describe('full getter', () => {
    it('should return full name as "firstName lastName"', () => {
      const fullName = FullName.create('John', 'Doe');
      expect(fullName.full).toBe('John Doe');
    });

    it('should combine multiple words correctly', () => {
      const fullName = FullName.create('Jean Claude', 'Van Damme');
      expect(fullName.full).toBe('Jean Claude Van Damme');
    });
  });

  describe('getFirstName', () => {
    it('should return the first name', () => {
      const fullName = FullName.create('John', 'Doe');
      expect(fullName.getFirstName()).toBe('John');
    });
  });

  describe('getLastName', () => {
    it('should return the last name', () => {
      const fullName = FullName.create('John', 'Doe');
      expect(fullName.getLastName()).toBe('Doe');
    });
  });

  describe('equals', () => {
    it('should return true for equal full names', () => {
      const name1 = FullName.create('John', 'Doe');
      const name2 = FullName.create('John', 'Doe');
      expect(name1.equals(name2)).toBe(true);
    });

    it('should return false for different first names', () => {
      const name1 = FullName.create('John', 'Doe');
      const name2 = FullName.create('Jane', 'Doe');
      expect(name1.equals(name2)).toBe(false);
    });

    it('should return false for different last names', () => {
      const name1 = FullName.create('John', 'Doe');
      const name2 = FullName.create('John', 'Smith');
      expect(name1.equals(name2)).toBe(false);
    });

    it('should return false for completely different names', () => {
      const name1 = FullName.create('John', 'Doe');
      const name2 = FullName.create('Jane', 'Smith');
      expect(name1.equals(name2)).toBe(false);
    });

    it('should be case-sensitive in comparison', () => {
      const name1 = FullName.create('John', 'Doe');
      const name2 = FullName.create('john', 'doe');
      expect(name1.equals(name2)).toBe(false);
    });

    it('should handle whitespace in comparison', () => {
      const name1 = FullName.create('John', 'Doe');
      const name2 = FullName.create('  John  ', '  Doe  ');
      expect(name1.equals(name2)).toBe(true);
    });
  });

  describe('toString', () => {
    it('should return full name as string', () => {
      const fullName = FullName.create('John', 'Doe');
      expect(fullName.toString()).toBe('John Doe');
    });
  });

  describe('immutability', () => {
    it('should use private fields protected by TypeScript', () => {
      const fullName = FullName.create('John', 'Doe');
      expect(fullName.getFirstName()).toBe('John');
      expect(fullName.getLastName()).toBe('Doe');
    });
  });
});
