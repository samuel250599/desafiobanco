import { test, expect } from '@playwright/test';
import { config } from '../../src/config/env.config';
import { UserFactory } from '../../src/factories/user.factory';

test.describe('Authentication Tests @auth @regression', () => {
  const baseUrl = config.baseUrl;

  test('should login successfully with valid credentials @smoke', async ({ request }) => {
    // Create a user first
    const userData = UserFactory.createValidUser();

    const createResponse = await request.post(`${baseUrl}/usuarios`, {
      headers: { 'Content-Type': 'application/json' },
      data: userData,
    });

    expect(createResponse.status()).toBe(201);

    // Login with created user
    const response = await request.post(`${baseUrl}/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: {
        email: userData.email,
        password: userData.password,
      },
    });

    expect(response.status()).toBe(200);
    const data = await response.json() as { message: string; authorization: string };
    expect(data).toHaveProperty('message');
    expect(data).toHaveProperty('authorization');
    expect(data.authorization).toMatch(/^Bearer .+$/);

    // Cleanup
    const createData = await createResponse.json() as { _id: string };
    await request.delete(`${baseUrl}/usuarios/${createData._id}`);
  });

  test('should fail login with invalid email', async ({ request }) => {
    const response = await request.post(`${baseUrl}/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: {
        email: 'invalid@email.com',
        password: 'anypassword',
      },
    });

    expect(response.status()).toBe(401);
    const data = await response.json();
    expect(data).toBeDefined();
  });

  test('should fail login with invalid password', async ({ request }) => {
    // Create a user first
    const userData = UserFactory.createValidUser();

    const createResponse = await request.post(`${baseUrl}/usuarios`, {
      headers: { 'Content-Type': 'application/json' },
      data: userData,
    });

    // Try to login with wrong password
    const response = await request.post(`${baseUrl}/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: {
        email: userData.email,
        password: 'wrongpassword',
      },
    });

    expect(response.status()).toBe(401);

    // Cleanup
    if (createResponse.status() === 201) {
      const createData = await createResponse.json() as { _id: string };
      await request.delete(`${baseUrl}/usuarios/${createData._id}`);
    }
  });

  test('should fail login with missing email', async ({ request }) => {
    const response = await request.post(`${baseUrl}/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: {
        password: 'anypassword',
      },
    });

    expect(response.status()).toBe(400);
  });

  test('should fail login with missing password', async ({ request }) => {
    const response = await request.post(`${baseUrl}/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: {
        email: 'test@test.com',
      },
    });

    expect(response.status()).toBe(400);
  });

  test('should fail login with empty credentials', async ({ request }) => {
    const response = await request.post(`${baseUrl}/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: {
        email: '',
        password: '',
      },
    });

    expect(response.status()).toBe(400);
  });

  test('should fail login with invalid email format', async ({ request }) => {
    const response = await request.post(`${baseUrl}/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: {
        email: 'not-an-email',
        password: 'password',
      },
    });

    expect(response.status()).toBe(400);
  });

  test('should receive valid token on successful login', async ({ request }) => {
    // Create a user first
    const userData = UserFactory.createValidUser();

    await request.post(`${baseUrl}/usuarios`, {
      headers: { 'Content-Type': 'application/json' },
      data: userData,
    });

    // Login
    const response = await request.post(`${baseUrl}/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: {
        email: userData.email,
        password: userData.password,
      },
    });

    expect(response.status()).toBe(200);
    const data = await response.json() as { authorization: string };

    // Token should have Bearer prefix
    expect(data.authorization).toMatch(/^Bearer\s+.+$/);

    // Cleanup - get user list to find and delete
    const listResponse = await request.get(`${baseUrl}/usuarios?email=${userData.email}`);
    if (listResponse.status() === 200) {
      const listData = await listResponse.json() as { usuarios: Array<{ _id: string; email: string }> };
      const user = listData.usuarios.find(u => u.email === userData.email);
      if (user) {
        await request.delete(`${baseUrl}/usuarios/${user._id}`);
      }
    }
  });

  test('should be able to access protected resources after login', async ({ request }) => {
    // Create a user first
    const userData = UserFactory.createValidUser();

    const createResponse = await request.post(`${baseUrl}/usuarios`, {
      headers: { 'Content-Type': 'application/json' },
      data: userData,
    });

    const createData = await createResponse.json() as { _id: string };

    // Login
    const loginResponse = await request.post(`${baseUrl}/login`, {
      headers: { 'Content-Type': 'application/json' },
      data: {
        email: userData.email,
        password: userData.password,
      },
    });

    const loginData = await loginResponse.json() as { authorization: string };
    const token = loginData.authorization.replace('Bearer ', '');

    // Use token to make authenticated request
    const getResponse = await request.get(`${baseUrl}/usuarios`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    expect(getResponse.status()).toBe(200);

    // Cleanup
    await request.delete(`${baseUrl}/usuarios/${createData._id}`);
  });

  test('should handle concurrent logins with same credentials', async ({ request }) => {
    // Create a user first
    const userData = UserFactory.createValidUser();

    const createResponse = await request.post(`${baseUrl}/usuarios`, {
      headers: { 'Content-Type': 'application/json' },
      data: userData,
    });

    // Concurrent login attempts
    const promises = Array.from({ length: 3 }, () =>
      request.post(`${baseUrl}/login`, {
        headers: { 'Content-Type': 'application/json' },
        data: {
          email: userData.email,
          password: userData.password,
        },
      })
    );

    const responses = await Promise.all(promises);

    // All logins should succeed
    for (const response of responses) {
      expect(response.status()).toBe(200);
    }

    // Cleanup
    if (createResponse.status() === 201) {
      const createData = await createResponse.json() as { _id: string };
      await request.delete(`${baseUrl}/usuarios/${createData._id}`);
    }
  });
});