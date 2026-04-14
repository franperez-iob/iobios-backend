/**
 * Email Value Object
 * Encapsulates email validation logic and ensures only valid emails exist.
 * This is a core DDD building block - a value object that is immutable.
 */
export class Email {
  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static create(value: string): Email {
    const trimmed = value.trim().toLowerCase();
    if (!this.isValid(trimmed)) {
      throw new Error(`Invalid email format: ${value}`);
    }
    return new Email(trimmed);
  }

  private static isValid(email: string): boolean {
    // RFC 5322 simplified pattern
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  get() {
    return this.value;
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
