import { APIRequestContext } from '@playwright/test';
import { HttpClient, HttpResponse } from '../clients/http.client';
import { User, UserListResponse, CreateUserData, UpdateUserData } from '../factories/user.factory';

export interface GetUserOptions {
  limit?: number;
  skip?: number;
}

/**
 * Users API Client
 * Encapsulates all user-related API operations
 */
export class UsersAPI {
  private httpClient: HttpClient;
  private readonly basePath = '/usuarios';

  constructor(request: APIRequestContext, baseUrl: string) {
    this.httpClient = new HttpClient(request, baseUrl);
  }

  /**
   * Create a new user
   * POST /usuarios
   */
  async create(userData: CreateUserData): Promise<HttpResponse<{ message: string; _id: string }>> {
    return this.httpClient.post<{ message: string; _id: string }>(
      this.basePath,
      userData
    );
  }

  /**
   * Get user by ID
   * GET /usuarios/{id}
   */
  async getById(id: string): Promise<HttpResponse<User>> {
    return this.httpClient.get<User>(`${this.basePath}/${id}`);
  }

  /**
   * List all users with optional pagination
   * GET /usuarios
   */
  async list(options?: GetUserOptions): Promise<HttpResponse<UserListResponse>> {
    const params: Record<string, number> = {};

    if (options?.limit) {
      params.limit = options.limit;
    }
    if (options?.skip) {
      params.skip = options.skip;
    }

    return this.httpClient.get<UserListResponse>(this.basePath, { params });
  }

  /**
   * Update user by ID
   * PUT /usuarios/{id}
   */
  async update(id: string, userData: UpdateUserData): Promise<HttpResponse<{ message: string }>> {
    return this.httpClient.put<{ message: string }>(
      `${this.basePath}/${id}`,
      userData
    );
  }

  /**
   * Delete user by ID
   * DELETE /usuarios/{id}
   */
  async delete(id: string): Promise<HttpResponse<{ message: string }>> {
    return this.httpClient.delete<{ message: string }>(`${this.basePath}/${id}`);
  }

  /**
   * Helper: Create user and return its ID
   */
  async createAndGetId(userData: CreateUserData): Promise<string> {
    const response = await this.create(userData);

    if (response.status !== 201) {
      throw new Error(`Failed to create user: ${JSON.stringify(response.data)}`);
    }

    const data = response.data as { _id: string };
    return data._id;
  }

  /**
   * Helper: Create user and return full user object
   */
  async createAndFetch(userData: CreateUserData): Promise<User> {
    const id = await this.createAndGetId(userData);
    const response = await this.getById(id);

    if (response.status !== 200) {
      throw new Error(`Failed to fetch created user: ${JSON.stringify(response.data)}`);
    }

    return response.data;
  }

  /**
   * Set authentication token for subsequent requests
   */
  setAuthToken(token: string): void {
    this.httpClient.setAuthToken(token);
  }

  /**
   * Clear authentication token
   */
  clearAuthToken(): void {
    this.httpClient.clearAuthToken();
  }
}