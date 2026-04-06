import { faker } from '@faker-js/faker';

export interface User {
  nome: string;
  email: string;
  password: string;
  administrador: 'true' | 'false';
  _id?: string;
}

export interface UserListResponse {
  quantidade: number;
  usuarios: User[];
}

export interface CreateUserData {
  nome?: string;
  email?: string;
  password?: string;
  administrador?: 'true' | 'false';
}

export interface UpdateUserData extends CreateUserData {
  _id?: string;
}

/**
 * Test Data Builder for User entity
 * Generates valid and invalid user data for testing
 */
export class UserFactory {
  /**
   * Generate a valid user with random data
   */
  static createValidUser(overrides: CreateUserData = {}): User {
    return {
      nome: overrides.nome ?? faker.person.fullName(),
      email: overrides.email ?? faker.internet.email(),
      password: overrides.password ?? this.generateValidPassword(),
      administrador: overrides.administrador ?? (Math.random() > 0.5 ? 'true' : 'false'),
    };
  }

  /**
   * Generate a valid admin user
   */
  static createAdminUser(overrides: CreateUserData = {}): User {
    return {
      ...this.createValidUser(overrides),
      administrador: 'true',
    };
  }

  /**
   * Generate a valid non-admin user
   */
  static createNonAdminUser(overrides: CreateUserData = {}): User {
    return {
      ...this.createValidUser(overrides),
      administrador: 'false',
    };
  }

  /**
   * Generate user with invalid email format
   */
  static createUserWithInvalidEmail(): CreateUserData {
    return {
      nome: faker.person.fullName(),
      email: 'invalid-email-format',
      password: this.generateValidPassword(),
      administrador: 'false',
    };
  }

  /**
   * Generate user with empty name
   */
  static createUserWithEmptyName(): CreateUserData {
    return {
      nome: '',
      email: faker.internet.email(),
      password: this.generateValidPassword(),
      administrador: 'false',
    };
  }

  /**
   * Generate user with short password (below 5 characters)
   */
  static createUserWithShortPassword(): CreateUserData {
    return {
      nome: faker.person.fullName(),
      email: faker.internet.email(),
      password: '123', // Below minimum
      administrador: 'false',
    };
  }

  /**
   * Generate user with empty password
   */
  static createUserWithEmptyPassword(): CreateUserData {
    return {
      nome: faker.person.fullName(),
      email: faker.internet.email(),
      password: '',
      administrador: 'false',
    };
  }

  /**
   * Generate user missing nome field
   */
  static createUserMissingNome(): Omit<CreateUserData, 'nome'> {
    return {
      email: faker.internet.email(),
      password: this.generateValidPassword(),
      administrador: 'false',
    };
  }

  /**
   * Generate user missing email field
   */
  static createUserMissingEmail(): Omit<CreateUserData, 'email'> {
    return {
      nome: faker.person.fullName(),
      password: this.generateValidPassword(),
      administrador: 'false',
    };
  }

  /**
   * Generate user missing password field
   */
  static createUserMissingPassword(): Omit<CreateUserData, 'password'> {
    return {
      nome: faker.person.fullName(),
      email: faker.internet.email(),
      administrador: 'false',
    };
  }

  /**
   * Generate user missing administrador field
   */
  static createUserMissingAdministrador(): Omit<CreateUserData, 'administrador'> {
    return {
      nome: faker.person.fullName(),
      email: faker.internet.email(),
      password: this.generateValidPassword(),
    };
  }

  /**
   * Generate multiple users for concurrency testing
   */
  static createMultipleUsers(count: number): User[] {
    return Array.from({ length: count }, () => this.createValidUser());
  }

  /**
   * Generate valid password (at least 5 characters)
   */
  static generateValidPassword(): string {
    return faker.internet.password({ length: 12 });
  }

  /**
   * Generate unique email to avoid conflicts in concurrent tests
   */
  static generateUniqueEmail(): string {
    return `test_${Date.now()}_${faker.string.alphanumeric(8)}@${faker.internet.domainName()}`;
  }

  /**
   * Create a copy of user with specific overrides
   */
  static copyUser(user: User, overrides: Partial<User> = {}): User {
    return { ...user, ...overrides };
  }
}