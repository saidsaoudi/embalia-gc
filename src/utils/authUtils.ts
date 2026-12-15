import {
  USER_ROLES,
  type BackofficeUser,
  type UserRole,
  type UserValidationErrors,
} from '../types/order.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidUserRole(value: string): value is UserRole {
  return USER_ROLES.includes(value as UserRole);
}

export function validateUserForm(input: {
  fullName: string;
  email: string;
  password?: string;
  requirePassword: boolean;
  role: string;
}): { valid: boolean; errors: UserValidationErrors } {
  const errors: UserValidationErrors = {};

  if (!input.fullName || input.fullName.trim().length < 2) {
    errors.fullName = 'Le nom complet est requis (minimum 2 caractères).';
  }

  const normalizedEmail = normalizeEmail(input.email ?? '');
  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    errors.email = 'Veuillez saisir une adresse email valide.';
  }

  const pwd = input.password ?? '';
  if (input.requirePassword) {
    if (pwd.length < 6) {
      errors.password = 'Le mot de passe doit contenir au moins 6 caractères.';
    }
  } else if (pwd.length > 0 && pwd.length < 6) {
    errors.password = 'Le nouveau mot de passe doit contenir au moins 6 caractères.';
  }

  if (!isValidUserRole(input.role)) {
    errors.role = 'Veuillez choisir un rôle valide.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function filterUsers(
  users: BackofficeUser[],
  searchQuery: string,
  roleFilter: UserRole | 'Tous' = 'Tous',
): BackofficeUser[] {
  const q = searchQuery.trim().toLowerCase();
  return users.filter((u) => {
    if (roleFilter !== 'Tous' && u.role !== roleFilter) return false;
    if (!q) return true;
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });
}
