import Ajv from 'ajv';

const ajv = new Ajv({ allErrors: true, strict: false });

/**
 * JSON Schema for User creation request
 */
export const createUserSchema = {
  type: 'object',
  required: ['nome', 'email', 'password', 'administrador'],
  properties: {
    nome: { type: 'string', minLength: 1 },
    email: { type: 'string', format: 'email' },
    password: { type: 'string', minLength: 5 },
    administrador: { type: 'string', enum: ['true', 'false'] },
  },
  additionalProperties: false,
};

/**
 * JSON Schema for User response
 */
export const userResponseSchema = {
  type: 'object',
  required: ['_id', 'nome', 'email', 'password', 'administrador'],
  properties: {
    _id: { type: 'string' },
    nome: { type: 'string' },
    email: { type: 'string' },
    password: { type: 'string' },
    administrador: { type: 'string', enum: ['true', 'false'] },
  },
  additionalProperties: true,
};

/**
 * JSON Schema for User list response
 */
export const userListResponseSchema = {
  type: 'object',
  required: ['quantidade', 'usuarios'],
  properties: {
    quantidade: { type: 'integer', minimum: 0 },
    usuarios: {
      type: 'array',
      items: userResponseSchema,
    },
  },
  additionalProperties: true,
};

/**
 * JSON Schema for create user response
 */
export const createUserResponseSchema = {
  type: 'object',
  required: ['message', '_id'],
  properties: {
    message: { type: 'string' },
    _id: { type: 'string' },
  },
  additionalProperties: true,
};

/**
 * JSON Schema for error response
 */
export const errorResponseSchema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
    error: { type: 'string' },
  },
  additionalProperties: true,
};

/**
 * JSON Schema for delete response
 */
export const deleteUserResponseSchema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
  },
  additionalProperties: true,
};

/**
 * Compile validators for reuse
 */
export const validators = {
  createUser: ajv.compile(createUserSchema),
  userResponse: ajv.compile(userResponseSchema),
  userListResponse: ajv.compile(userListResponseSchema),
  createUserResponse: ajv.compile(createUserResponseSchema),
  errorResponse: ajv.compile(errorResponseSchema),
  deleteUserResponse: ajv.compile(deleteUserResponseSchema),
};

/**
 * Validate data against a schema
 */
export function validateSchema<T>(validator: Ajv['validate'], data: unknown): { valid: boolean; errors?: string[]; data?: T } {
  const valid = validator(data);

  if (valid) {
    return { valid: true, data: data as T };
  }

  return {
    valid: false,
    errors: validator.errors?.map((e) => `${e.instancePath} ${e.message}`),
  };
}

/**
 * Assert that data matches schema, throwing on failure
 */
export function assertSchema<T>(validator: Ajv['validate'], data: unknown): asserts data is T {
  const result = validateSchema<T>(validator, data);

  if (!result.valid) {
    throw new Error(`Schema validation failed: ${result.errors?.join(', ')}`);
  }
}