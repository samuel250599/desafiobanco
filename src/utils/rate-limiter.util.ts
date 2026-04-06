/**
 * Rate Limiter utility for testing rate limit behavior
 */
export class RateLimiter {
  private requests: number[] = [];
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(maxRequests: number = 100, windowMs: number = 60000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  /**
   * Check if a request can be made
   */
  canMakeRequest(): boolean {
    this.cleanOldRequests();
    return this.requests.length < this.maxRequests;
  }

  /**
   * Record a request
   */
  recordRequest(): void {
    this.requests.push(Date.now());
  }

  /**
   * Get current request count in the window
   */
  getCurrentCount(): number {
    this.cleanOldRequests();
    return this.requests.length;
  }

  /**
   * Get remaining requests allowed
   */
  getRemaining(): number {
    return Math.max(0, this.maxRequests - this.getCurrentCount());
  }

  /**
   * Get time until the window resets (ms until oldest request expires)
   */
  getTimeUntilReset(): number {
    if (this.requests.length === 0) return 0;
    const oldestRequest = Math.min(...this.requests);
    return Math.max(0, this.windowMs - (Date.now() - oldestRequest));
  }

  /**
   * Clean requests outside the current window
   */
  private cleanOldRequests(): void {
    const cutoff = Date.now() - this.windowMs;
    this.requests = this.requests.filter((timestamp) => timestamp >= cutoff);
  }

  /**
   * Reset the rate limiter
   */
  reset(): void {
    this.requests = [];
  }

  /**
   * Wait until we can make a request
   */
  async waitForSlot(): Promise<void> {
    while (!this.canMakeRequest()) {
      const waitTime = Math.min(this.getTimeUntilReset(), 1000);
      await new Promise((resolve) => setTimeout(resolve, waitTime));
    }
  }
}

/**
 * Execute a burst of requests and track results
 */
export async function executeBurst<T>(
  executor: () => Promise<T>,
  count: number,
  options?: { parallel?: boolean }
): Promise<{ successful: T[]; failed: Error[] }> {
  const { parallel = false } = options ?? {};

  const successful: T[] = [];
  const failed: Error[] = [];

  if (parallel) {
    const results = await Promise.allSettled(
      Array.from({ length: count }, () => executor())
    );

    for (const result of results) {
      if (result.status === 'fulfilled') {
        successful.push(result.value);
      } else {
        failed.push(result.reason);
      }
    }
  } else {
    for (let i = 0; i < count; i++) {
      try {
        const result = await executor();
        successful.push(result);
      } catch (error) {
        failed.push(error instanceof Error ? error : new Error(String(error)));
      }
    }
  }

  return { successful, failed };
}

/**
 * Measure request duration
 */
export async function measureDuration<T>(
  executor: () => Promise<T>
): Promise<{ result: T; duration: number }> {
  const start = Date.now();
  const result = await executor();
  const duration = Date.now() - start;
  return { result, duration };
}

/**
 * Retry a request with exponential backoff
 */
export async function retryWithBackoff<T>(
  executor: () => Promise<T>,
  options: {
    maxRetries?: number;
    initialDelay?: number;
    maxDelay?: number;
    backoffFactor?: number;
    shouldRetry?: (error: Error) => boolean;
  } = {}
): Promise<T> {
  const {
    maxRetries = 3,
    initialDelay = 1000,
    maxDelay = 10000,
    backoffFactor = 2,
    shouldRetry = () => true,
  } = options;

  let lastError: Error | null = null;
  let delay = initialDelay;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await executor();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt === maxRetries || !shouldRetry(lastError)) {
        throw lastError;
      }

      await new Promise((resolve) => setTimeout(resolve, delay));
      delay = Math.min(delay * backoffFactor, maxDelay);
    }
  }

  throw lastError ?? new Error('Unexpected error in retry logic');
}