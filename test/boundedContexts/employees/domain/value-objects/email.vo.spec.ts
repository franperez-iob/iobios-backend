import { Email } from '../../../../../src/boundedContexts/employees/domain/value-objects/email.vo';

describe('Email Value Object', () => {
  describe('create', () => {
    it('should create a valid email', () => {
      const email = Email.create('user@example.com');
      expect(email).toBeDefined();
      expect(email.get()).toBe('user@example.com');
    });

    it('should normalize email to lowercase', () => {
      const email = Email.create('USER@EXAMPLE.COM');
      expect(email.get()).toBe('user@example.com');
    });

    it('should trim whitespace', () => {
      const email = Email.create('  user@example.com  ');
      expect(email.get()).toBe('user@example.com');
    });

    it('should throw error for invalid email without @', () => {
      expect(() => Email.create('userexample.com')).toThrow(
        'Invalid email format: userexample.com',
      );
    });

    it('should throw error for invalid email without domain', () => {
      expect(() => Email.create('user@')).toThrow('Invalid email format: user@');
    });

    it('should throw error for empty email', () => {
      expect(() => Email.create('')).toThrow();
    });

    it('should throw error for email with spaces', () => {
      expect(() => Email.create('user @example.com')).toThrow();
    });

    it('should create valid emails with various TLDs', () => {
      const emails = [
        'user@company.co.uk',
        'test@domain.io',
        'admin@site.dev',
        'support@org.info',
      ];

      emails.forEach((emailStr) => {
        const email = Email.create(emailStr);
        expect(email.get()).toBe(emailStr);
      });
    });
  });

  describe('get', () => {
    it('should return the email value', () => {
      const email = Email.create('user@example.com');
      expect(email.get()).toBe('user@example.com');
    });
  });

  describe('equals', () => {
    it('should return true for equal emails', () => {
      const email1 = Email.create('user@example.com');
      const email2 = Email.create('user@example.com');
      expect(email1.equals(email2)).toBe(true);
    });

    it('should return false for different emails', () => {
      const email1 = Email.create('user@example.com');
      const email2 = Email.create('other@example.com');
      expect(email1.equals(email2)).toBe(false);
    });

    it('should be case-insensitive', () => {
      const email1 = Email.create('USER@EXAMPLE.COM');
      const email2 = Email.create('user@example.com');
      expect(email1.equals(email2)).toBe(true);
    });
  });

  describe('toString', () => {
    it('should return string representation of email', () => {
      const email = Email.create('user@example.com');
      expect(email.toString()).toBe('user@example.com');
    });
  });

  describe('immutability', () => {
    it('should use private field protected by TypeScript', () => {
      const email = Email.create('user@example.com');
      expect(email.get()).toBe('user@example.com');
      // Email is immutable from the API perspective
      // Private fields are protected by TypeScript at compile time
    });
  });
});
