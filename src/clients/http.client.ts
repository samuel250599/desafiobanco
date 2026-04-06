import { APIRequestContext, APIResponse } from '@playwright/test';
import { Logger } from '../utils/logger.util';

export interface RequestOptions {
  headers?: Record<string, string>;
  data?: unknown;
  params?: Record<string, string | number | boolean>;
  timeout?: number;
}

export interface HttpResponse<T = unknown> {
  status: number;
  statusText: string;
  data: T;
  headers: Record<string, string>;
  duration: number;
}

export class HttpClient {
  private readonly logger: Logger;
  private readonly baseUrl: string;
  private request: APIRequestContext;

  constructor(request: APIRequestContext, baseUrl: string) {
    this.request = request;
    this.baseUrl = baseUrl;
    this.logger = new Logger('HttpClient');
  }

  /**
   * Build full URL with query params
   */
  private buildUrl(endpoint: string, params?: Record<string, string | number | boolean>): string {
    const url = new URL(`${this.baseUrl}${endpoint}`);

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, String(value));
      });
    }

    return url.toString();
  }

  /**
   * Extract response data safely
   */
  private async extractData<T>(response: APIResponse): Promise<T> {
    try {
      const text = await response.text();
      return text ? JSON.parse(text) : null;
    } catch {
      return null as T;
    }
  }

  /**
   * Generic request wrapper with logging
   */
  private async requestWithLog<T>(
    method: string,
    endpoint: string,
    options: RequestOptions = {}
  ): Promise<HttpResponse<T>> {
    const startTime = Date.now();
    const url = this.buildUrl(endpoint, options.params);

    this.logger.request(`${method.toUpperCase()} ${endpoint}`, {
      headers: options.headers,
      body: options.data,
    });

    let response: APIResponse;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    switch (method.toLowerCase()) {
      case 'get':
        response = await this.request.get(url, { headers, timeout: options.timeout });
        break;
      case 'post':
        response = await this.request.post(url, { headers, data: options.data, timeout: options.timeout });
        break;
      case 'put':
        response = await this.request.put(url, { headers, data: options.data, timeout: options.timeout });
        break;
      case 'patch':
        response = await this.request.patch(url, { headers, data: options.data, timeout: options.timeout });
        break;
      case 'delete':
        response = await this.request.delete(url, { headers, timeout: options.timeout });
        break;
      default:
        throw new Error(`Unsupported HTTP method: ${method}`);
    }

    const duration = Date.now() - startTime;
    const data = await this.extractData<T>(response);
    const responseHeaders = response.headers();

    const httpResponse: HttpResponse<T> = {
      status: response.status(),
      statusText: response.statusText(),
      data,
      headers: responseHeaders,
      duration,
    };

    this.logger.response(endpoint, httpResponse.status, duration, httpResponse.data);

    return httpResponse;
  }

  async get<T>(endpoint: string, options?: RequestOptions): Promise<HttpResponse<T>> {
    return this.requestWithLog<T>('get', endpoint, options);
  }

  async post<T>(endpoint: string, data?: unknown, options?: RequestOptions): Promise<HttpResponse<T>> {
    return this.requestWithLog<T>('post', endpoint, { ...options, data });
  }

  async put<T>(endpoint: string, data?: unknown, options?: RequestOptions): Promise<HttpResponse<T>> {
    return this.requestWithLog<T>('put', endpoint, { ...options, data });
  }

  async patch<T>(endpoint: string, data?: unknown, options?: RequestOptions): Promise<HttpResponse<T>> {
    return this.requestWithLog<T>('patch', endpoint, { ...options, data });
  }

  async delete<T>(endpoint: string, options?: RequestOptions): Promise<HttpResponse<T>> {
    return this.requestWithLog<T>('delete', endpoint, options);
  }

  /**
   * Set authorization header for subsequent requests
   */
  setAuthToken(token: string): void {
    this.request = this.request.extend({
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  /**
   * Clear authorization header
   */
  clearAuthToken(): void {
    this.request = this.request.extend({
      headers: {},
    });
  }
}