/**
 * FullName Value Object
 * Encapsulates first and last name as an immutable value object.
 * Provides operations like generating display names.
 */
export class FullName {
  private readonly firstName: string;
  private readonly lastName: string;

  private constructor(firstName: string, lastName: string) {
    this.firstName = firstName;
    this.lastName = lastName;
  }

  static create(firstName: string, lastName: string): FullName {
    const first = firstName.trim();
    const last = lastName.trim();

    if (!first || !last) {
      throw new Error('First and last name cannot be empty');
    }

    if (first.length > 100 || last.length > 100) {
      throw new Error('Name length cannot exceed 100 characters');
    }

    return new FullName(first, last);
  }

  get full(): string {
    return `${this.firstName} ${this.lastName}`;
  }

  getFirstName(): string {
    return this.firstName;
  }

  getLastName(): string {
    return this.lastName;
  }

  equals(other: FullName): boolean {
    return this.firstName === other.firstName && this.lastName === other.lastName;
  }

  toString(): string {
    return this.full;
  }
}
