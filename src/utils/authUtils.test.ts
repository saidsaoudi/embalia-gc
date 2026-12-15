import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterUsers,
  isValidUserRole,
  normalizeEmail,
  validateUserForm,
} from './authUtils';
import type { BackofficeUser } from '../types/order';

const sampleUsers: BackofficeUser[] = [
  {
    id: 1,
    fullName: 'Said Essaoudi',
    email: 'said@embalia.ma',
    role: 'Admin',
    isActive: true,
    createdAt: '2026-12-10T10:00:00.000Z',
    lastLoginAt: '2026-12-14T08:00:00.000Z',
  },
  {
    id: 2,
    fullName: 'Salma Berrada',
    email: 'salma@embalia.ma',
    role: 'Gestionnaire',
    isActive: true,
    createdAt: '2026-12-11T10:00:00.000Z',
    lastLoginAt: null,
  },
  {
    id: 3,
    fullName: 'Youssef Amrani',
    email: 'atelier@embalia.ma',
    role: 'Production',
    isActive: false,
    createdAt: '2026-12-12T10:00:00.000Z',
    lastLoginAt: null,
  },
];

test('normalizeEmail trims and lowercases email', () => {
  assert.equal(normalizeEmail('  Admin@Embalia.MA '), 'admin@embalia.ma');
});

test('validateUserForm enforces required fields and optional update password', () => {
  const invalidCreate = validateUserForm({
    fullName: 'A',
    email: 'bad-email',
    password: '123',
    requirePassword: true,
    role: 'Unknown',
  });
  assert.equal(invalidCreate.valid, false);
  assert.ok(invalidCreate.errors.fullName);
  assert.ok(invalidCreate.errors.email);
  assert.ok(invalidCreate.errors.password);
  assert.ok(invalidCreate.errors.role);

  const validUpdateWithoutPassword = validateUserForm({
    fullName: 'Salma Berrada',
    email: 'salma@embalia.ma',
    password: '',
    requirePassword: false,
    role: 'Gestionnaire',
  });
  assert.equal(validUpdateWithoutPassword.valid, true);
});

test('filterUsers filters by name, email, and role', () => {
  assert.equal(filterUsers(sampleUsers, 'salma').length, 1);
  assert.equal(filterUsers(sampleUsers, 'embalia.ma').length, 3);
  assert.equal(filterUsers(sampleUsers, '', 'Production').length, 1);
  assert.equal(filterUsers(sampleUsers, 'salma', 'Admin').length, 0);
});

test('isValidUserRole checks allowed roles', () => {
  assert.equal(isValidUserRole('Admin'), true);
  assert.equal(isValidUserRole('SuperUser'), false);
});
