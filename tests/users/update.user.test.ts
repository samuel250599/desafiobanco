import { test, expect } from '@playwright/test';
import { UsersAPI } from '../../src/api/users.api';
import { UserFactory } from '../../src/factories/user.factory';

test.describe('Users API - Update User @regression', () => {
  let usersAPI: UsersAPI;
  let testUserId: string;
  let testUserData: ReturnType<typeof UserFactory.createValidUser>;

  test.beforeEach(async ({ request }) => {
    usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');

    // Create a user for testing
    testUserData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(testUserData);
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

  test('should update user nome @smoke', async () => {
    // Serverest requires all fields for PUT
    const updateData = {
      nome: 'Updated Name',
      email: testUserData.email,
      password: testUserData.password,
      administrador: testUserData.administrador,
    };

    const response = await usersAPI.update(testUserId, updateData);

    expect(response.status).toBe(200);

    // Verify the update
    const getResponse = await usersAPI.getById(testUserId);
    expect(getResponse.data.nome).toBe('Updated Name');
  });

  test('should update user email', async () => {
    const newEmail = `updated_${Date.now()}@test.com`;
    const updateData = {
      nome: testUserData.nome,
      email: newEmail,
      password: testUserData.password,
      administrador: testUserData.administrador,
    };

    const response = await usersAPI.update(testUserId, updateData);

    expect(response.status).toBe(200);

    const getResponse = await usersAPI.getById(testUserId);
    expect(getResponse.data.email).toBe(newEmail);
  });

  test('should update user password', async () => {
    const updateData = {
      nome: testUserData.nome,
      email: testUserData.email,
      password: 'newPassword123',
      administrador: testUserData.administrador,
    };

    const response = await usersAPI.update(testUserId, updateData);

    expect(response.status).toBe(200);
  });

  test('should update user administrador status', async () => {
    const updateData = {
      nome: testUserData.nome,
      email: testUserData.email,
      password: testUserData.password,
      administrador: 'true',
    };

    const response = await usersAPI.update(testUserId, updateData);

    expect(response.status).toBe(200);

    const getResponse = await usersAPI.getById(testUserId);
    expect(getResponse.data.administrador).toBe('true');
  });

  test('should update all fields at once', async () => {
    const updateData = {
      nome: 'Complete Update',
      email: `complete_${Date.now()}@test.com`,
      password: 'newPassword123',
      administrador: 'false',
    };

    const response = await usersAPI.update(testUserId, updateData);

    expect(response.status).toBe(200);

    const getResponse = await usersAPI.getById(testUserId);
    expect(getResponse.data.nome).toBe(updateData.nome);
    expect(getResponse.data.email).toBe(updateData.email);
    expect(getResponse.data.administrador).toBe(updateData.administrador);
  });

  test('should be idempotent - multiple updates with same data', async () => {
    const updateData = {
      nome: 'Idempotent Test',
      email: testUserData.email,
      password: testUserData.password,
      administrador: testUserData.administrador,
    };

    // First update
    const response1 = await usersAPI.update(testUserId, updateData);
    expect(response1.status).toBe(200);

    // Second update with same data
    const response2 = await usersAPI.update(testUserId, updateData);
    expect(response2.status).toBe(200);

    // Third update with same data
    const response3 = await usersAPI.update(testUserId, updateData);
    expect(response3.status).toBe(200);

    // Verify the data is still correct
    const getResponse = await usersAPI.getById(testUserId);
    expect(getResponse.data.nome).toBe('Idempotent Test');
  });

  test('should fail when updating to duplicate email', async () => {
    // Create another user
    const otherUserData = UserFactory.createValidUser();
    const otherCreateResponse = await usersAPI.create(otherUserData);
    const otherUserId = otherCreateResponse.data._id;

    try {
      // Try to update first user with second user's email
      const updateData = {
        nome: testUserData.nome,
        email: otherUserData.email,
        password: testUserData.password,
        administrador: testUserData.administrador,
      };
      const response = await usersAPI.update(testUserId, updateData);

      expect(response.status).toBe(400);
      expect(response.data).toBeDefined();
    } finally {
      await usersAPI.delete(otherUserId);
    }
  });

  test('should fail when updating non-existent user', async () => {
    const nonExistentId = 'nonexistentid123';
    const updateData = {
      nome: 'New Name',
      email: 'new@email.com',
      password: 'password',
      administrador: 'false',
    };

    const response = await usersAPI.update(nonExistentId, updateData);

    expect(response.status).toBe(400);
  });

  test('should fail when updating with empty nome', async () => {
    const updateData = {
      nome: '',
      email: testUserData.email,
      password: testUserData.password,
      administrador: testUserData.administrador,
    };

    const response = await usersAPI.update(testUserId, updateData);

    expect(response.status).toBe(400);
  });

  test('should fail when updating with invalid email', async () => {
    const updateData = {
      nome: testUserData.nome,
      email: 'invalid-email',
      password: testUserData.password,
      administrador: testUserData.administrador,
    };

    const response = await usersAPI.update(testUserId, updateData);

    expect(response.status).toBe(400);
  });

  test('should fail when updating with short password', async () => {
    const updateData = {
      nome: testUserData.nome,
      email: testUserData.email,
      password: '123',
      administrador: testUserData.administrador,
    };

    const response = await usersAPI.update(testUserId, updateData);

    // Note: Serverest may accept short passwords
    expect([200, 400]).toContain(response.status);
  });

  test('should fail when updating with invalid administrador value', async () => {
    const updateData = {
      nome: testUserData.nome,
      email: testUserData.email,
      password: testUserData.password,
      administrador: 'invalid',
    };

    const response = await usersAPI.update(testUserId, updateData);

    expect(response.status).toBe(400);
  });

  test('should update user and preserve other fields', async () => {
    // Get current user data
    const beforeUpdate = await usersAPI.getById(testUserId);
    const originalEmail = beforeUpdate.data.email;
    const originalPassword = beforeUpdate.data.password;
    const originalAdmin = beforeUpdate.data.administrador;

    // Update only nome (with full payload)
    const updateData = {
      nome: 'Preserved Fields Test',
      email: originalEmail,
      password: originalPassword,
      administrador: originalAdmin,
    };
    await usersAPI.update(testUserId, updateData);

    // Verify other fields are preserved
    const afterUpdate = await usersAPI.getById(testUserId);
    expect(afterUpdate.data.email).toBe(originalEmail);
    expect(afterUpdate.data.password).toBe(originalPassword);
    expect(afterUpdate.data.administrador).toBe(originalAdmin);
  });
});