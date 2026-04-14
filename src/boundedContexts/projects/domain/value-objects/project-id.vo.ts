/**
 * ProjectId Value Object (Aggregate ID)
 * Represents a unique identifier for a project in a type-safe manner.
 */
export class ProjectId {
  private readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static create(value: string): ProjectId {
    if (!value || value.trim() === '') {
      throw new Error('ProjectId cannot be empty');
    }
    return new ProjectId(value);
  }

  get(): string {
    return this.value;
  }

  equals(other: ProjectId): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
