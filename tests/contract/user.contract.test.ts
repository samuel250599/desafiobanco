import { test, expect } from '@playwright/test';
import Ajv from 'ajv';
import { UsersAPI } from '../../src/api/users.api';
import { UserFactory } from '../../src/factories/user.factory';

const ajv = new Ajv({ allErrors: true, strict: false });

// JSON Schemas for Serverest API
const createUserResponseSchema = {
  type: 'object',
  required: ['message', '_id'],
  properties: {
    message: { type: 'string' },
    _id: { type: 'string' },
  },
  additionalProperties: true,
};

const userSchema = {
  type: 'object',
  required: ['_id', 'nome', 'email', 'password', 'administrador'],
  properties: {
    _id: { type: 'string' },
    nome: { type: 'string' },
    email: { type: 'string' },
    password: { type: 'string' },
    administrador: { type: 'string' },
  },
  additionalProperties: true,
};

const userListResponseSchema = {
  type: 'object',
  required: ['quantidade', 'usuarios'],
  properties: {
    quantidade: { type: 'integer' },
    usuarios: {
      type: 'array',
      items: userSchema,
    },
  },
  additionalProperties: true,
};

const errorResponseSchema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
    error: { type: 'string' },
    nome: { type: 'string' },
    email: { type: 'string' },
    password: { type: 'string' },
    administrador: { type: 'string' },
  },
  additionalProperties: true,
};

test.describe('Contract Tests - Users API @contract @regression', () => {
  let usersAPI: UsersAPI;
  const createdUserIds: string[] = [];

  test.beforeEach(async ({ request }) => {
    usersAPI = new UsersAPI(request, process.env.BASE_URL || 'https://serverest.dev');
  });

  test.afterEach(async () => {
    for (const userId of createdUserIds) {
      try {
        await usersAPI.delete(userId);
      } catch {
        // Ignore cleanup errors
      }
    }
  });

  test('create user response should match schema @smoke', async () => {
    const userData = UserFactory.createValidUser();
    const response = await usersAPI.create(userData);

    if (response.data._id) {
      createdUserIds.push(response.data._id);
    }

    const validate = ajv.compile(createUserResponseSchema);
    const valid = validate(response.data);

    expect(valid).toBe(true);
    if (!valid) {
      console.log('Validation errors:', validate.errors);
    }
  });

  test('get user response should match schema', async () => {
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;
    if (userId) createdUserIds.push(userId);

    const response = await usersAPI.getById(userId);

    const validate = ajv.compile(userSchema);
    const valid = validate(response.data);

    expect(valid).toBe(true);
    if (!valid) {
      console.log('Validation errors:', validate.errors);
    }
  });

  test('list users response should match schema', async () => {
    const response = await usersAPI.list();

    const validate = ajv.compile(userListResponseSchema);
    const valid = validate(response.data);

    expect(valid).toBe(true);
    if (!valid) {
      console.log('Validation errors:', validate.errors);
    }
  });

  test('error response should match schema for invalid user creation', async () => {
    const userData = UserFactory.createUserWithInvalidEmail();

    const response = await usersAPI.create(userData as Parameters<typeof usersAPI.create>[0]);

    expect(response.status).toBe(400);

    const validate = ajv.compile(errorResponseSchema);
    const valid = validate(response.data);

    expect(valid).toBe(true);
    if (!valid) {
      console.log('Validation errors:', validate.errors);
    }
  });

  test('user object should have correct field types', async () => {
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;
    if (userId) createdUserIds.push(userId);

    const response = await usersAPI.getById(userId);
    const user = response.data;

    expect(typeof user._id).toBe('string');
    expect(typeof user.nome).toBe('string');
    expect(typeof user.email).toBe('string');
    expect(typeof user.password).toBe('string');
    expect(typeof user.administrador).toBe('string');
    expect(['true', 'false']).toContain(user.administrador);
  });

  test('user list should have correct field types', async () => {
    const response = await usersAPI.list();
    const data = response.data;

    expect(typeof data.quantidade).toBe('number');
    expect(Array.isArray(data.usuarios)).toBe(true);

    if (data.usuarios.length > 0) {
      const user = data.usuarios[0];
      expect(typeof user._id).toBe('string');
      expect(typeof user.nome).toBe('string');
      expect(typeof user.email).toBe('string');
      expect(typeof user.password).toBe('string');
      expect(typeof user.administrador).toBe('string');
    }
  });

  test('create response should have required fields', async () => {
    const userData = UserFactory.createValidUser();
    const response = await usersAPI.create(userData);

    if (response.data._id) {
      createdUserIds.push(response.data._id);
    }

    expect(response.data).toHaveProperty('message');
    expect(response.data).toHaveProperty('_id');

    expect(typeof response.data.message).toBe('string');
    expect(typeof response.data._id).toBe('string');
    expect(response.data._id.length).toBeGreaterThan(0);
  });

  test('user response should have all required fields', async () => {
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;
    if (userId) createdUserIds.push(userId);

    const response = await usersAPI.getById(userId);

    expect(response.data).toHaveProperty('_id');
    expect(response.data).toHaveProperty('nome');
    expect(response.data).toHaveProperty('email');
    expect(response.data).toHaveProperty('password');
    expect(response.data).toHaveProperty('administrador');
  });

  test('error response should have error information', async () => {
    const response = await usersAPI.getById('invalid-nonexistent-id');

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.data).toBeDefined();
  });

  test('created user data should match request payload', async () => {
    const userData = UserFactory.createValidUser();
    const createResponse = await usersAPI.create(userData);
    const userId = createResponse.data._id;
    if (userId) createdUserIds.push(userId);

    const getResponse = await usersAPI.getById(userId);
    const retrievedUser = getResponse.data;

    // Verify the retrieved user matches the created data
    expect(retrievedUser.nome).toBe(userData.nome);
    expect(retrievedUser.email).toBe(userData.email);
    expect(retrievedUser.administrador).toBe(userData.administrador);
    // Password might be hashed, so we don't compare it directly
  });
});