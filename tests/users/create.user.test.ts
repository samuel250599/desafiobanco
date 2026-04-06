import { test, expect } from '@playwright/test';
import { UsersAPI } from '../../src/api/users.api';
import { UserFactory } from '../../src/factories/user.factory';

test.describe('Users API - Create User @regression @smoke', () => {
  let usersAPI: UsersAPI;
  const createdUserIds: string[] = [];

  test.beforeEach(async ({ request }) => {
    usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');
  });

  test.afterEach(async () => {
    // Cleanup: Delete all created users
    for (const userId of createdUserIds) {
      try {
        await usersAPI.delete(userId);
      } catch {
        // Ignore cleanup errors
      }
    }
  });

  test('should create a user with valid data @smoke', async () => {
    const userData = UserFactory.createValidUser();

    const response = await usersAPI.create(userData);

    expect(response.status).toBe(201);
    expect(response.data).toHaveProperty('message', 'Cadastro realizado com sucesso');
    expect(response.data).toHaveProperty('_id');

    if (response.data._id) {
      createdUserIds.push(response.data._id);
    }
  });

  test('should create an admin user', async () => {
    const userData = UserFactory.createAdminUser();

    const response = await usersAPI.create(userData);

    expect(response.status).toBe(201);
    expect(response.data).toHaveProperty('_id');

    // Verify the user is admin by fetching
    const userId = response.data._id;
    if (userId) {
      createdUserIds.push(userId);
      const getResponse = await usersAPI.getById(userId);
      expect(getResponse.data.administrador).toBe('true');
    }
  });

  test('should create a non-admin user', async () => {
    const userData = UserFactory.createNonAdminUser();

    const response = await usersAPI.create(userData);

    expect(response.status).toBe(201);

    const userId = response.data._id;
    if (userId) {
      createdUserIds.push(userId);
      const getResponse = await usersAPI.getById(userId);
      expect(getResponse.data.administrador).toBe('false');
    }
  });

  test('should fail when email already exists', async () => {
    const userData = UserFactory.createValidUser();

    // Create first user
    const firstResponse = await usersAPI.create(userData);
    if (firstResponse.data._id) {
      createdUserIds.push(firstResponse.data._id);
    }

    // Try to create with same email
    const duplicateData = UserFactory.copyUser(userData, {
      nome: 'Different Name',
    });

    const response = await usersAPI.create(duplicateData as Parameters<typeof usersAPI.create>[0]);

    expect(response.status).toBe(400);
    // Serverest returns error object with field names
    expect(response.data).toBeDefined();
  });

  test('should fail when email is invalid', async () => {
    const userData = UserFactory.createUserWithInvalidEmail();

    const response = await usersAPI.create(userData as Parameters<typeof usersAPI.create>[0]);

    expect(response.status).toBe(400);
    expect(response.data).toBeDefined();
  });

  test('should create user with short password (API accepts)', async () => {
    // Note: Serverest API accepts passwords of any length
    // This test documents the actual behavior
    const userData = UserFactory.createUserWithShortPassword();

    const response = await usersAPI.create(userData as Parameters<typeof usersAPI.create>[0]);

    // API accepts short passwords
    expect([200, 201]).toContain(response.status);

    if (response.data._id) {
      createdUserIds.push(response.data._id);
    }
  });

  test('should fail when nome is empty', async () => {
    const userData = UserFactory.createUserWithEmptyName();

    const response = await usersAPI.create(userData as Parameters<typeof usersAPI.create>[0]);

    expect(response.status).toBe(400);
    expect(response.data).toBeDefined();
  });

  test('should fail when password is empty', async () => {
    const userData = UserFactory.createUserWithEmptyPassword();

    const response = await usersAPI.create(userData as Parameters<typeof usersAPI.create>[0]);

    expect(response.status).toBe(400);
    expect(response.data).toBeDefined();
  });

  test('should fail when nome is missing', async () => {
    const userData = UserFactory.createUserMissingNome();

    const response = await usersAPI.create(userData as Parameters<typeof usersAPI.create>[0]);

    expect(response.status).toBe(400);
    expect(response.data).toBeDefined();
  });

  test('should fail when email is missing', async () => {
    const userData = UserFactory.createUserMissingEmail();

    const response = await usersAPI.create(userData as Parameters<typeof usersAPI.create>[0]);

    expect(response.status).toBe(400);
    expect(response.data).toBeDefined();
  });

  test('should fail when password is missing', async () => {
    const userData = UserFactory.createUserMissingPassword();

    const response = await usersAPI.create(userData as Parameters<typeof usersAPI.create>[0]);

    expect(response.status).toBe(400);
    expect(response.data).toBeDefined();
  });

  test('should fail when administrador is missing', async () => {
    const userData = UserFactory.createUserMissingAdministrador();

    const response = await usersAPI.create(userData as Parameters<typeof usersAPI.create>[0]);

    expect(response.status).toBe(400);
    expect(response.data).toBeDefined();
  });

  test('should fail when administrador has invalid value', async () => {
    const userData = UserFactory.createValidUser({
      administrador: 'invalid' as 'true' | 'false',
    });

    const response = await usersAPI.create(userData);

    expect(response.status).toBe(400);
    expect(response.data).toBeDefined();
  });

  test('should create user with special characters in nome', async () => {
    const userData = UserFactory.createValidUser({
      nome: "José da Silva O'Brien",
    });

    const response = await usersAPI.create(userData);

    expect(response.status).toBe(201);

    if (response.data._id) {
      createdUserIds.push(response.data._id);
    }
  });

  test('should create user with email containing numbers', async () => {
    const userData = UserFactory.createValidUser({
      email: `user123_${Date.now()}@test.com`,
    });

    const response = await usersAPI.create(userData);

    expect(response.status).toBe(201);

    if (response.data._id) {
      createdUserIds.push(response.data._id);
    }
  });
});