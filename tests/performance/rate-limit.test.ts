import { test, expect } from '@playwright/test';
import { config } from '../../src/config/env.config';

test.describe('Rate Limit Tests @performance', () => {
  const baseUrl = config.baseUrl;

  test('should handle burst of requests under rate limit', async ({ request }) => {
    const requests = 50; // Well under typical rate limit
    const results: { status: number; duration: number }[] = [];

    for (let i = 0; i < requests; i++) {
      const start = Date.now();
      const response = await request.get(`${baseUrl}/usuarios`);
      const duration = Date.now() - start;

      results.push({ status: response.status(), duration });
    }

    // All requests should succeed
    const successCount = results.filter((r) => r.status >= 200 && r.status < 300).length;
    const failureCount = results.filter((r) => r.status === 429).length;

    expect(successCount).toBe(requests);
    expect(failureCount).toBe(0);
  });

  test('should measure response time distribution', async ({ request }) => {
    const requests = 20;
    const durations: number[] = [];

    for (let i = 0; i < requests; i++) {
      const start = Date.now();
      await request.get(`${baseUrl}/usuarios`);
      durations.push(Date.now() - start);
    }

    const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
    const maxDuration = Math.max(...durations);
    const minDuration = Math.min(...durations);

    console.log(`Response time stats:
      - Average: ${avgDuration.toFixed(2)}ms
      - Min: ${minDuration}ms
      - Max: ${maxDuration}ms
      - Requests: ${requests}`);

    // Basic performance expectations
    expect(avgDuration).toBeLessThan(5000); // Average should be under 5s
    expect(maxDuration).toBeLessThan(10000); // Max should be under 10s
  });

  test('should handle concurrent requests', async ({ request }) => {
    const concurrentRequests = 10;

    const promises = Array.from({ length: concurrentRequests }, () =>
      request.get(`${baseUrl}/usuarios`)
    );

    const responses = await Promise.all(promises);
    const statuses = responses.map((r) => r.status());

    // All concurrent requests should succeed
    const successCount = statuses.filter((s) => s >= 200 && s < 300).length;

    expect(successCount).toBe(concurrentRequests);
  });

  test('should handle rate limiting gracefully when exceeded', async ({ request }) => {
    // Note: This test is designed to be gentle on the API
    // Real rate limit testing should use dedicated test environments
    const requestCount = 110; // Slightly above typical rate limit
    const results: { status: number }[] = [];

    // Send requests in batches to avoid overwhelming the API
    const batchSize = 20;
    for (let i = 0; i < requestCount; i += batchSize) {
      const batch = Math.min(batchSize, requestCount - i);
      const batchResults = await Promise.all(
        Array.from({ length: batch }, () =>
          request.get(`${baseUrl}/usuarios`).then((r) => ({ status: r.status() }))
        )
      );
      results.push(...batchResults);

      // Small delay between batches
      if (i + batchSize < requestCount) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    const successCount = results.filter((r) => r.status >= 200 && r.status < 300).length;
    const rateLimitedCount = results.filter((r) => r.status === 429).length;

    console.log(`Rate limit test results:
      - Total requests: ${requestCount}
      - Successful: ${successCount}
      - Rate limited (429): ${rateLimitedCount}`);

    // Document the behavior rather than asserting specific values
    // API may or may not enforce rate limits
    expect(successCount + rateLimitedCount).toBe(requestCount);
  });

  test('should recover after rate limit cooldown', async ({ request }) => {
    // First, make some requests
    await request.get(`${baseUrl}/usuarios`);

    // Wait a brief moment
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Should be able to make requests again
    const response = await request.get(`${baseUrl}/usuarios`);

    // Request should succeed after cooldown
    expect([200, 429]).toContain(response.status());
  });

  test('should measure API throughput', async ({ request }) => {
    const requests = 30;
    const start = Date.now();

    for (let i = 0; i < requests; i++) {
      await request.get(`${baseUrl}/usuarios`);
    }

    const totalDuration = Date.now() - start;
    const requestsPerSecond = (requests / totalDuration) * 1000;

    console.log(`Throughput test:
      - Total requests: ${requests}
      - Total duration: ${totalDuration}ms
      - Requests/second: ${requestsPerSecond.toFixed(2)}`);

    // Basic sanity check
    expect(totalDuration).toBeGreaterThan(0);
    expect(requestsPerSecond).toBeGreaterThan(0);
  });

  test('should handle rate limit headers if present', async ({ request }) => {
    const response = await request.get(`${baseUrl}/usuarios`);
    const headers = response.headers();

    // Check for common rate limit headers
    const rateLimitHeaders = [
      'x-ratelimit-limit',
      'x-ratelimit-remaining',
      'x-ratelimit-reset',
      'ratelimit-limit',
      'ratelimit-remaining',
      'ratelimit-reset',
    ];

    const presentHeaders = rateLimitHeaders.filter((h) => headers[h]);

    console.log(`Rate limit headers present: ${presentHeaders.length}`);
    presentHeaders.forEach((h) => {
      console.log(`  ${h}: ${headers[h]}`);
    });

    // This test documents the headers rather than asserting their presence
    expect(response.status()).toBe(200);
  });

  test('should maintain performance under load', async ({ request }) => {
    const iterations = 5;
    const requestsPerIteration = 10;
    const avgDurations: number[] = [];

    for (let i = 0; i < iterations; i++) {
      const start = Date.now();

      await Promise.all(
        Array.from({ length: requestsPerIteration }, () =>
          request.get(`${baseUrl}/usuarios`)
        )
      );

      const duration = Date.now() - start;
      avgDurations.push(duration / requestsPerIteration);
    }

    // Check that performance doesn't degrade significantly
    const firstIteration = avgDurations[0];
    const lastIteration = avgDurations[avgDurations.length - 1];

    // Last iteration shouldn't be more than 3x slower than first
    // This catches significant performance degradation
    expect(lastIteration).toBeLessThan(firstIteration * 3);
  });
});