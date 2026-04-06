import { APIRequestContext } from '@playwright/test';
import { config } from '../config/env.config';

export interface AuthToken {
  token: string;
  expiresAt: number;
}

export interface LoginResponse {
  message: string;
  authorization: string;
}

/**
 * Authentication utility for JWT token management
 */
export class AuthUtil {
  private request: APIRequestContext;
  private baseUrl: string;
  private cachedToken: AuthToken | null = null;
  private readonly loginPath = '/login';

  constructor(request: APIRequestContext, baseUrl: string = config.baseUrl) {
    this.request = request;
    this.baseUrl = baseUrl;
  }

  /**
   * Login and get a valid JWT token
   */
  async login(email: string = config.admin.email, password: string = config.admin.password): Promise<string> {
    const response = await this.request.post(`${this.baseUrl}${this.loginPath}`, {
      headers: { 'Content-Type': 'application/json' },
      data: { email, password },
    });

    if (response.status() !== 200) {
      const error = await response.text();
      throw new Error(`Login failed: ${response.status()} - ${error}`);
    }

    const data = await response.json() as LoginResponse;

    // Serverest returns authorization as "Bearer <token>"
    const token = data.authorization.replace('Bearer ', '');

    // Cache token with 1 hour expiry (conservative estimate)
    this.cachedToken = {
      token,
      expiresAt: Date.now() + 3600000, // 1 hour
    };

    return token;
  }

  /**
   * Get a valid token (from cache or fresh login)
   */
  async getValidToken(): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now()) {
      return this.cachedToken.token;
    }

    return this.login();
  }

  /**
   * Generate an invalid token (malformed)
   */
  static generateInvalidToken(): string {
    return 'invalid.token.format';
  }

  /**
   * Generate an expired token simulation
   * Note: Serverest doesn't have real token expiry, but this simulates the concept
   */
  static generateExpiredToken(): string {
    // Return a token-like string that represents an expired token
    return 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE1MTYyMzkwMjJ9.expired';
  }

  /**
   * Clear cached token
   */
  clearToken(): void {
    this.cachedToken = null;
  }

  /**
   * Create a new user and return credentials
   */
  async registerAndLogin(userData?: { nome?: string; email?: string; password?: string; administrador?: 'true' | 'false' }): Promise<{ token: string; email: string; password: string }> {
    const { faker } = await import('@faker-js/faker');

    const email = userData?.email ?? faker.internet.email();
    const password = userData?.password ?? faker.internet.password({ length: 12 });
    const nome = userData?.nome ?? faker.person.fullName();
    const administrador = userData?.administrador ?? 'false';

    // Create user
    const createResponse = await this.request.post(`${this.baseUrl}/usuarios`, {
      headers: { 'Content-Type': 'application/json' },
      data: { nome, email, password, administrador },
    });

    if (createResponse.status() !== 201) {
      throw new Error(`Failed to create user: ${await createResponse.text()}`);
    }

    // Login with new user
    const token = await this.login(email, password);

    return { token, email, password };
  }
}