import { test, expect } from '@playwright/test';
import { UsersAPI } from '../../src/api/users.api';
import { UserFactory } from '../../src/factories/user.factory';

test.describe('Users API - Get User @regression', () => {
  let usersAPI: UsersAPI;
  let testUserId: string;

  test.beforeEach(async ({ request }) => {
    usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');

    // Create a user for testing
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    testUserId = createResponse.data._id;
  });

  test.afterEach(async () => {
    // Cleanup
    if (testUserId) {
      try {
        await usersAPI.delete(testUserId);
      } catch {
        // Ignore cleanup errors
      }
    }
  });

  test('should get user by valid ID @smoke', async () => {
    const response = await usersAPI.getById(testUserId);

    expect(response.status).toBe(200);
    expect(response.data).toHaveProperty('_id', testUserId);
    expect(response.data).toHaveProperty('nome');
    expect(response.data).toHaveProperty('email');
    expect(response.data).toHaveProperty('password');
    expect(response.data).toHaveProperty('administrador');
  });

  test('should return 400 for non-existent user ID', async () => {
    const nonExistentId = 'nonexistentid123';

    const response = await usersAPI.getById(nonExistentId);

    expect(response.status).toBe(400);
    expect(response.data).toHaveProperty('message');
  });

  test('should return 400 for invalid ID format', async () => {
    const invalidId = '';

    const response = await usersAPI.getById(invalidId);

    expect(response.status).toBe(400);
  });

  test('should return user with correct administrador value', async () => {
    // Create admin user
    const adminData = UserFactory.createAdminUser();
    const adminResponse = await usersAPI.create(adminData);
    const adminId = adminResponse.data._id;

    try {
      const response = await usersAPI.getById(adminId);

      expect(response.status).toBe(200);
      expect(response.data.administrador).toBe('true');
    } finally {
      await usersAPI.delete(adminId);
    }
  });

  test('should return complete user object', async () => {
    const response = await usersAPI.getById(testUserId);

    expect(response.status).toBe(200);

    const user = response.data;
    expect(user).toHaveProperty('_id');
    expect(user).toHaveProperty('nome');
    expect(user).toHaveProperty('email');
    expect(user).toHaveProperty('password');
    expect(user).toHaveProperty('administrador');

    // Verify types
    expect(typeof user._id).toBe('string');
    expect(typeof user.nome).toBe('string');
    expect(typeof user.email).toBe('string');
    expect(typeof user.password).toBe('string');
    expect(typeof user.administrador).toBe('string');
  });

  test('should return user matching created data', async () => {
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;

    try {
      const response = await usersAPI.getById(userId);

      expect(response.status).toBe(200);
      expect(response.data.nome).toBe(userData.nome);
      expect(response.data.email).toBe(userData.email);
      expect(response.data.administrador).toBe(userData.administrador);
    } finally {
      await usersAPI.delete(userId);
    }
  });
});