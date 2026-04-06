import { test, expect } from '@playwright/test';
import { UsersAPI } from '../../src/api/users.api';
import { UserFactory } from '../../src/factories/user.factory';

test.describe('Users API - List Users @regression', () => {
  let usersAPI: UsersAPI;
  const createdUserIds: string[] = [];

  test.beforeEach(async ({ request }) => {
    usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');
  });

  test.afterEach(async () => {
    // Cleanup all created users
    for (const userId of createdUserIds) {
      try {
        await usersAPI.delete(userId);
      } catch {
        // Ignore cleanup errors
      }
    }
    createdUserIds.length = 0;
  });

  test('should list all users @smoke', async () => {
    const response = await usersAPI.list();

    expect(response.status).toBe(200);
    expect(response.data).toHaveProperty('quantidade');
    expect(response.data).toHaveProperty('usuarios');
    expect(Array.isArray(response.data.usuarios)).toBe(true);
    expect(typeof response.data.quantidade).toBe('number');
  });

  test('should return correct count of users', async () => {
    // Create some users
    const usersToCreate = 3;
    for (let i = 0; i < usersToCreate; i++) {
      const userData = UserFactory.createValidUser();
      const createResponse = await usersAPI.create(userData);
      if (createResponse.data._id) {
        createdUserIds.push(createResponse.data._id);
      }
    }

    const response = await usersAPI.list();

    expect(response.status).toBe(200);
    expect(response.data.quantidade).toBeGreaterThanOrEqual(usersToCreate);
  });

  test('should return users with correct structure', async () => {
    // Create a user to ensure at least one exists
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    if (createResponse.data._id) {
      createdUserIds.push(createResponse.data._id);
    }

    const response = await usersAPI.list();

    expect(response.status).toBe(200);

    if (response.data.usuarios.length > 0) {
      const user = response.data.usuarios[0];
      expect(user).toHaveProperty('_id');
      expect(user).toHaveProperty('nome');
      expect(user).toHaveProperty('email');
      expect(user).toHaveProperty('password');
      expect(user).toHaveProperty('administrador');
    }
  });

  test('should support pagination with limit parameter', async () => {
    // Create multiple users
    for (let i = 0; i < 5; i++) {
      const userData = UserFactory.createValidUser();
      const createResponse = await usersAPI.create(userData);
      if (createResponse.data._id) {
        createdUserIds.push(createResponse.data._id);
      }
    }

    const response = await usersAPI.list({ limit: 2 });

    expect(response.status).toBe(200);
    expect(response.data.usuarios.length).toBeLessThanOrEqual(2);
  });

  test('should support pagination with skip parameter', async () => {
    // Create multiple users
    for (let i = 0; i < 5; i++) {
      const userData = UserFactory.createValidUser();
      const createResponse = await usersAPI.create(userData);
      if (createResponse.data._id) {
        createdUserIds.push(createResponse.data._id);
      }
    }

    const response1 = await usersAPI.list();
    const response2 = await usersAPI.list({ skip: 2 });

    expect(response1.status).toBe(200);
    expect(response2.status).toBe(200);

    // The total count should be the same
    expect(response1.data.quantidade).toBe(response2.data.quantidade);
  });

  test('should handle empty result gracefully', async () => {
    // This test depends on the API state
    // Most APIs return empty array rather than error
    const response = await usersAPI.list({ limit: 0 });

    expect(response.status).toBe(200);
    expect(response.data).toHaveProperty('usuarios');
    expect(Array.isArray(response.data.usuarios)).toBe(true);
  });

  test('should return consistent quantidade across paginated requests', async () => {
    // Create multiple users
    for (let i = 0; i < 5; i++) {
      const userData = UserFactory.createValidUser();
      const createResponse = await usersAPI.create(userData);
      if (createResponse.data._id) {
        createdUserIds.push(createResponse.data._id);
      }
    }

    const response1 = await usersAPI.list({ limit: 2 });
    const response2 = await usersAPI.list({ limit: 3 });
    const response3 = await usersAPI.list();

    // All requests should return same total count
    expect(response1.data.quantidade).toBe(response2.data.quantidade);
    expect(response2.data.quantidade).toBe(response3.data.quantidade);
  });

  test('should include newly created user in list', async () => {
    // Get initial count
    const initialResponse = await usersAPI.list();
    const initialCount = initialResponse.data.quantidade;

    // Create a user
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    if (createResponse.data._id) {
      createdUserIds.push(createResponse.data._id);
    }

    // Get new count
    const newResponse = await usersAPI.list();

    expect(newResponse.data.quantidade).toBe(initialCount + 1);
    expect(newResponse.data.usuarios.some((u) => u._id === createResponse.data._id)).toBe(true);
  });
});