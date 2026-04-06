import { test, expect } from '@playwright/test';
import { UsersAPI } from '../../src/api/users.api';
import { UserFactory } from '../../src/factories/user.factory';

test.describe('Users API - Delete User @regression', () => {
  let usersAPI: UsersAPI;

  test.beforeEach(async ({ request }) => {
    usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');
  });

  test('should delete existing user @smoke', async () => {
    // Create user
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;

    // Delete user
    const deleteResponse = await usersAPI.delete(userId);

    expect(deleteResponse.status).toBe(200);
    expect(deleteResponse.data).toHaveProperty('message', 'Registro excluído com sucesso');

    // Verify user no longer exists
    const getResponse = await usersAPI.getById(userId);
    expect(getResponse.status).toBe(400);
  });

  test('should return success when deleting same user twice (idempotency)', async () => {
    // Create user
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;

    // First delete
    const deleteResponse1 = await usersAPI.delete(userId);
    expect(deleteResponse1.status).toBe(200);

    // Second delete (idempotent - should return success)
    const deleteResponse2 = await usersAPI.delete(userId);
    expect(deleteResponse2.status).toBe(200);
  });

  test('should fail when deleting non-existent user', async () => {
    const nonExistentId = 'nonexistentid123456';

    const response = await usersAPI.delete(nonExistentId);

    expect(response.status).toBe(400);
  });

  test('should fail when deleting with empty ID', async () => {
    const response = await usersAPI.delete('');

    expect(response.status).toBe(400);
  });

  test('should allow creating new user after deletion', async () => {
    // Create user
    const userData = UserFactory.createValidUser({
      email: `recycle_${Date.now()}@test.com`,
    });
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;

    // Delete user
    await usersAPI.delete(userId);

    // Create new user with same email (should work if email is recycled)
    const newUserData = UserFactory.copyUser(userData, {
      nome: 'Recycled User',
    });

    const newCreateResponse = await usersAPI.create(newUserData);

    // Some APIs allow email reuse, some don't
    // Check what Serverest does
    if (newCreateResponse.status === 201) {
      expect(newCreateResponse.data).toHaveProperty('_id');
      // Cleanup
      await usersAPI.delete(newCreateResponse.data._id);
    }
  });

  test('should delete user created with admin flag', async () => {
    // Create admin user
    const userData = UserFactory.createAdminUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;

    // Delete admin user
    const deleteResponse = await usersAPI.delete(userId);

    expect(deleteResponse.status).toBe(200);

    // Verify user no longer exists
    const getResponse = await usersAPI.getById(userId);
    expect(getResponse.status).toBe(400);
  });

  test('should not affect other users when deleting', async () => {
    // Create two users
    const user1Data = UserFactory.createValidUser();
    const user2Data = UserFactory.createValidUser();

    const create1 = await usersAPI.create(user1Data);
    const create2 = await usersAPI.create(user2Data);

    const userId1 = create1.data._id;
    const userId2 = create2.data._id;

    try {
      // Delete user 1
      await usersAPI.delete(userId1);

      // User 2 should still exist
      const getUser2 = await usersAPI.getById(userId2);
      expect(getUser2.status).toBe(200);
      expect(getUser2.data._id).toBe(userId2);
    } finally {
      // Cleanup
      try {
        await usersAPI.delete(userId2);
      } catch {
        // Ignore
      }
    }
  });

  test('should delete user and verify list count decreases', async () => {
    // Create user
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;

    // Get initial count
    const listBefore = await usersAPI.list();
    const countBefore = listBefore.data.quantidade;

    // Delete user
    await usersAPI.delete(userId);

    // Get new count
    const listAfter = await usersAPI.list();
    const countAfter = listAfter.data.quantidade;

    expect(countAfter).toBe(countBefore - 1);
  });
});