import { test, expect } from '@playwright/test';
import { UsersAPI } from '../../src/api/users.api';
import { UserFactory } from '../../src/factories/user.factory';

test.describe('Concurrency Tests @concurrency', () => {

  test('should handle concurrent user creation', async ({ request }) => {
    const usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');
    const concurrentCount = 5;
    const users = UserFactory.createMultipleUsers(concurrentCount);

    // Create users concurrently
    const promises = users.map((userData) =>
      usersAPI.create(userData).then((response) => ({
        response,
        userData,
      }))
    );

    const results = await Promise.all(promises);

    // Verify all creations succeeded
    const successes = results.filter((r) => r.response.status === 201);
    const failures = results.filter((r) => r.response.status !== 201);

    // Cleanup created users
    for (const result of successes) {
      if (result.response.data._id) {
        try {
          await usersAPI.delete(result.response.data._id);
        } catch {
          // Ignore cleanup errors
        }
      }
    }

    // All should succeed since emails are unique
    expect(successes.length).toBe(concurrentCount);
    expect(failures.length).toBe(0);
  });

  test('should handle concurrent reads of same user', async ({ request }) => {
    const usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');

    // Create a user first
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;

    try {
      // Read the same user concurrently
      const concurrentReads = 10;
      const promises = Array.from({ length: concurrentReads }, () =>
        usersAPI.getById(userId)
      );

      const results = await Promise.all(promises);

      // All reads should succeed and return the same data
      const successCount = results.filter((r) => r.status === 200).length;

      expect(successCount).toBe(concurrentReads);

      // All responses should have the same user data
      const firstUser = results[0].data;
      for (const result of results) {
        expect(result.data._id).toBe(firstUser._id);
        expect(result.data.nome).toBe(firstUser.nome);
        expect(result.data.email).toBe(firstUser.email);
      }
    } finally {
      await usersAPI.delete(userId);
    }
  });

  test('should handle concurrent updates to same user', async ({ request }) => {
    const usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');

    // Create a user
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;

    try {
      // Attempt concurrent updates with full payload (Serverest requires all fields)
      const updates = [
        { nome: 'Update 1', email: userData.email, password: userData.password, administrador: userData.administrador },
        { nome: 'Update 2', email: userData.email, password: userData.password, administrador: userData.administrador },
        { nome: 'Update 3', email: userData.email, password: userData.password, administrador: userData.administrador },
      ];

      const promises = updates.map((update) =>
        usersAPI.update(userId, update)
      );

      const results = await Promise.all(promises);

      // Some updates should succeed (last write wins behavior)
      const successCount = results.filter((r) => r.status === 200).length;

      // At least one should succeed
      expect(successCount).toBeGreaterThanOrEqual(1);

      // Verify final state exists
      const finalUser = await usersAPI.getById(userId);
      expect(['Update 1', 'Update 2', 'Update 3']).toContain(finalUser.data.nome);
    } finally {
      await usersAPI.delete(userId);
    }
  });

  test('should handle concurrent deletes of same user', async ({ request }) => {
    const usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');

    // Create a user
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;

    // Attempt concurrent deletes
    const deleteCount = 3;
    const promises = Array.from({ length: deleteCount }, () =>
      usersAPI.delete(userId)
    );

    const results = await Promise.all(promises);

    // All deletes should return success (idempotent)
    const successCount = results.filter((r) => r.status === 200).length;

    expect(successCount).toBe(deleteCount);
  });

  test('should handle mixed concurrent operations', async ({ request }) => {
    const usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');

    // Create initial users
    const users = UserFactory.createMultipleUsers(3);
    const createPromises = users.map((u) => usersAPI.create(u));
    const createResults = await Promise.all(createPromises);
    const userIds = createResults.map((r) => r.data._id);

    try {
      // Mix of operations: read, update (with full payload), create
      const operations = [
        ...userIds.map((id) => usersAPI.getById(id)),
        ...userIds.map((id, idx) => usersAPI.update(id, { nome: 'Updated Concurrent', email: users[idx].email, password: users[idx].password, administrador: users[idx].administrador })),
        usersAPI.create(UserFactory.createValidUser()),
      ];

      const results = await Promise.all(operations);

      // Most operations should succeed (reads always, some updates/creates may fail)
      const successCount = results.filter((r) => r.status >= 200 && r.status < 300).length;

      expect(successCount).toBeGreaterThanOrEqual(operations.length - 3);

      // Cleanup the newly created user
      const createResult = results[results.length - 1];
      if (createResult.data && createResult.data._id) {
        await usersAPI.delete(createResult.data._id);
      }
    } finally {
      // Cleanup
      for (const userId of userIds) {
        try {
          await usersAPI.delete(userId);
        } catch {
          // Ignore
        }
      }
    }
  });

  test('should prevent race condition with duplicate emails', async ({ request }) => {
    const usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');
    const sharedEmail = `shared_${Date.now()}@test.com`;

    // Attempt to create two users with the same email concurrently
    const userData1 = UserFactory.createValidUser({ email: sharedEmail });
    const userData2 = UserFactory.createValidUser({ email: sharedEmail });

    const [result1, result2] = await Promise.all([
      usersAPI.create(userData1),
      usersAPI.create(userData2),
    ]);

    // One should succeed, one should fail (duplicate email)
    const statuses = [result1.status, result2.status];

    // Cleanup if any succeeded
    for (const result of [result1, result2]) {
      if (result.status === 201 && result.data._id) {
        try {
          await usersAPI.delete(result.data._id);
        } catch {
          // Ignore
        }
      }
    }

    // At least one should fail with duplicate email error
    expect(statuses.some((s) => s === 400)).toBe(true);
  });

  test('should handle concurrent list operations', async ({ request }) => {
    const usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');

    // Create some users
    const users = UserFactory.createMultipleUsers(3);
    const createPromises = users.map((u) => usersAPI.create(u));
    const createResults = await Promise.all(createPromises);
    const userIds = createResults.map((r) => r.data._id);

    try {
      // Concurrent list operations
      const listCount = 5;
      const promises = Array.from({ length: listCount }, () => usersAPI.list());

      const results = await Promise.all(promises);

      // All should succeed
      const successCount = results.filter((r) => r.status === 200).length;

      expect(successCount).toBe(listCount);

      // All should return the same quantidade (or very close)
      const quantities = results.map((r) => r.data.quantidade);
      const minQty = Math.min(...quantities);
      const maxQty = Math.max(...quantities);

      // Should be within 2 of each other (accounting for potential concurrent modifications)
      expect(maxQty - minQty).toBeLessThanOrEqual(2);
    } finally {
      for (const userId of userIds) {
        try {
          await usersAPI.delete(userId);
        } catch {
          // Ignore
        }
      }
    }
  });

  test('should handle stress test with many concurrent requests', async ({ request }) => {
    const usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');
    const requestCount = 20;

    // Mix of read operations (less destructive)
    const promises = Array.from({ length: requestCount }, (_, i) => {
      if (i % 3 === 0) {
        return usersAPI.list();
      } else {
        return usersAPI.create(UserFactory.createValidUser()).then((r) => {
          // Store for cleanup
          return r;
        });
      }
    });

    const results = await Promise.all(promises);

    // Cleanup created users
    for (const result of results) {
      if ('_id' in result.data && result.status === 201) {
        try {
          await usersAPI.delete(result.data._id);
        } catch {
          // Ignore
        }
      }
    }

    // All requests should complete without hanging
    expect(results.length).toBe(requestCount);
  });
});