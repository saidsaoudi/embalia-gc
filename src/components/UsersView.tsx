import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/I18nContext';
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  USER_ROLES,
  type BackofficeUser,
  type UserCreateInput,
  type UserRole,
  type UserUpdateInput,
  type UserValidationErrors,
} from '../types/order';
import { filterUsers, validateUserForm } from '../utils/authUtils';
import { formatDateFr } from '../utils/orderMath';

interface UsersViewProps {
  users: BackofficeUser[];
  currentUser: BackofficeUser;
  canManageUsers: boolean;
  isLoading: boolean;
  onCreateUser: (input: UserCreateInput) => Promise<void>;
  onUpdateUser: (id: number, input: UserUpdateInput) => Promise<void>;
  onToggleStatus: (id: number, nextActive: boolean) => Promise<void>;
  onDeleteUser: (id: number) => Promise<void>;
}

const ROLE_STYLES: Record<UserRole, string> = {
  Admin: 'bg-[#F3E9D8] text-[#8A6229] border-[#E3CFAF]',
  Gestionnaire: 'bg-[#E9F1FB] text-[#1F5699] border-[#C9DCF5]',
  Production: 'bg-[#EEF6EF] text-[#247A4B] border-[#C5E2CE]',
};

export function UsersView({
  users,
  currentUser,
  canManageUsers,
  isLoading,
  onCreateUser,
  onUpdateUser,
  onToggleStatus,
  onDeleteUser,
}: UsersViewProps) {
  const { t, lang } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | 'Tous'>('Tous');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingUser, setEditingUser] = useState<BackofficeUser | null>(null);
  const [deletingUser, setDeletingUser] = useState<BackofficeUser | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = filterUsers(users, searchQuery, roleFilter);
  const adminCount = users.filter((u) => u.role === 'Admin').length;
  const activeCount = users.filter((u) => u.isActive).length;

  const handleToggleActive = async (user: BackofficeUser) => {
    setActionError(null);
    try {
      await onToggleStatus(user.id, !user.isActive);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Impossible de modifier le statut.',
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Cartes synthèse */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3.5 rounded-2xl border border-[#EAE2D6] bg-white px-4 py-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EADCC4] text-[#8F652A]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="tabular-nums text-xl font-bold text-[#231E19]">
              {users.length}
            </div>
            <div className="text-xs font-medium text-[#6C6155]">
              {lang === 'ar' ? 'مستخدمو الإدارة' : 'Utilisateurs backoffice'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#EAE2D6] bg-[#F3E9D8] px-4 py-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6D5B8] text-[#8F652A]">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="tabular-nums text-xl font-bold text-[#231E19]">
              {adminCount}
            </div>
            <div className="text-xs font-medium text-[#6C6155]">
              {lang === 'ar' ? 'المديرون' : 'Administrateurs'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3.5 rounded-2xl border border-[#EAE2D6] bg-[#EAF5EE] px-4 py-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#CFEAD9] text-[#247A4B]">
            <UserCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="tabular-nums text-xl font-bold text-[#231E19]">
              {activeCount}
            </div>
            <div className="text-xs font-medium text-[#6C6155]">
              {lang === 'ar' ? 'الحسابات النشطة' : 'Comptes actifs'}
            </div>
          </div>
        </div>
      </div>

      {/* Liste des utilisateurs */}
      <section className="rounded-2xl border border-[#EAE2D6] bg-white p-4 sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#231E19]">
              {t('users.title')}
            </h2>
            <p className="text-xs text-[#7A6E61]">
              {canManageUsers
                ? 'Créez et gérez les comptes d’accès au backoffice Embalia'
                : 'Seuls les administrateurs peuvent ajouter ou modifier des utilisateurs'}
            </p>
          </div>

          {canManageUsers && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#A57A3B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#8E672F] cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span>{t('users.addUser')}</span>
            </button>
          )}
        </div>

        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8172]" />
            <input
              type="search"
              aria-label="Rechercher un utilisateur par nom ou email"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'ar' ? 'ابحث بالاسم أو البريد الإلكتروني...' : 'Rechercher par nom ou email...'}
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] py-2.5 pl-10 pr-4 text-sm text-[#231E19] placeholder:text-[#9C9082] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filtrer par rôle"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as UserRole | 'Tous')}
            className="rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-medium text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none sm:w-44"
          >
            <option value="Tous">{lang === 'ar' ? 'جميع الأدوار' : 'Tous les rôles'}</option>
            {USER_ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-[#E8B4AE] bg-[#FDF2F0] px-4 py-2.5 text-xs font-medium text-[#A93529]"
          >
            {actionError}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3 py-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-[#F4EFE7]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DFD4C4] bg-[#FAF8F5] p-8 text-center text-sm text-[#7A6E61]">
            Aucun utilisateur trouvé pour ces critères.
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#EDE5D9] text-xs font-semibold text-[#6E6256]">
                    <th className="py-3 pr-3">{lang === 'ar' ? 'الاسم الكامل' : 'Nom complet'}</th>
                    <th className="py-3 px-3">{lang === 'ar' ? 'البريد الإلكتروني' : 'Email'}</th>
                    <th className="py-3 px-3">{lang === 'ar' ? 'الدور' : 'Rôle'}</th>
                    <th className="py-3 px-3">{lang === 'ar' ? 'الحالة' : 'Statut'}</th>
                    <th className="py-3 px-3">{lang === 'ar' ? 'آخر اتصال' : 'Dernière connexion'}</th>
                    {canManageUsers && (
                      <th className="py-3 pl-3 text-right">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F2ECE2]">
                  {filtered.map((user) => {
                    const isSelf = user.id === currentUser.id;
                    return (
                      <tr key={user.id} className="hover:bg-[#FAF7F2]">
                        <td className="py-3.5 pr-3 font-semibold text-[#231E19]">
                          <span>{user.fullName}</span>
                          {isSelf && (
                            <span className="ml-2 text-xs font-medium text-[#8F652A]">
                              (Vous)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-[#544A3F]">
                          {user.email}
                        </td>
                        <td className="py-3.5 px-3">
                          <span
                            className={`inline-block rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${
                              ROLE_STYLES[user.role]
                            }`}
                          >
                            {user.role}
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          {canManageUsers && !isSelf ? (
                            <button
                              type="button"
                              onClick={() => void handleToggleActive(user)}
                              aria-label={`${
                                user.isActive ? 'Désactiver' : 'Activer'
                              } ${user.fullName}`}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                user.isActive
                                  ? 'border-[#BFE2CD] bg-[#E6F4EC] text-[#1D6B41] hover:bg-[#D4EDDF]'
                                  : 'border-[#E6DDD0] bg-[#F4EFE7] text-[#6E6256] hover:bg-[#EAE1D3]'
                              }`}
                            >
                              {user.isActive ? 'Actif' : 'Désactivé'}
                            </button>
                          ) : (
                            <span
                              className={`inline-block rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                                user.isActive
                                  ? 'border-[#BFE2CD] bg-[#E6F4EC] text-[#1D6B41]'
                                  : 'border-[#E6DDD0] bg-[#F4EFE7] text-[#6E6256]'
                              }`}
                            >
                              {user.isActive ? 'Actif' : 'Désactivé'}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-xs text-[#665A4E] tabular-nums">
                          {user.lastLoginAt
                            ? formatDateFr(user.lastLoginAt)
                            : 'Jamais'}
                        </td>
                        {canManageUsers && (
                          <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingUser(user)}
                                aria-label={`Modifier ${user.fullName}`}
                                title="Modifier"
                                className="rounded-lg p-1.5 text-[#5D5246] hover:bg-[#EFE7DA] hover:text-[#8F652A] cursor-pointer"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => setDeletingUser(user)}
                                aria-label={`Supprimer ${user.fullName}`}
                                title={
                                  isSelf
                                    ? 'Vous ne pouvez pas supprimer votre compte'
                                    : 'Supprimer'
                                }
                                className="rounded-lg p-1.5 text-[#5D5246] hover:bg-[#FCECE9] hover:text-[#B93829] disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Cartes mobile */}
            <div className="space-y-3 md:hidden">
              {filtered.map((user) => {
                const isSelf = user.id === currentUser.id;
                return (
                  <article
                    key={user.id}
                    className="rounded-xl border border-[#EAE2D6] bg-[#FAF8F5] p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-[#231E19]">
                          {user.fullName}
                          {isSelf && (
                            <span className="ml-1.5 text-xs font-medium text-[#8F652A]">
                              (Vous)
                            </span>
                          )}
                        </h3>
                        <p className="text-xs text-[#665A4E]">{user.email}</p>
                      </div>
                      <span
                        className={`rounded-lg border px-2 py-0.5 text-xs font-semibold ${
                          ROLE_STYLES[user.role]
                        }`}
                      >
                        {user.role}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E8DFD1] pt-2.5 text-xs">
                      <span className="text-[#665A4E]">
                        Statut :{' '}
                        <strong className="text-[#231E19]">
                          {user.isActive ? 'Actif' : 'Désactivé'}
                        </strong>
                      </span>
                      {canManageUsers && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingUser(user)}
                            className="rounded-lg border border-[#E1D7C7] bg-white px-2.5 py-1.5 font-semibold text-[#8F652A]"
                          >
                            Modifier
                          </button>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => setDeletingUser(user)}
                              aria-label={`Supprimer ${user.fullName}`}
                              className="rounded-lg border border-[#F0C8C3] bg-white px-2.5 py-1.5 font-semibold text-[#B93829]"
                            >
                              Supprimer
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>

      {showCreateModal && (
        <UserFormModal
          mode="create"
          onClose={() => setShowCreateModal(false)}
          onSubmitCreate={onCreateUser}
        />
      )}

      {editingUser && (
        <UserFormModal
          mode="edit"
          user={editingUser}
          isSelf={editingUser.id === currentUser.id}
          onClose={() => setEditingUser(null)}
          onSubmitUpdate={onUpdateUser}
        />
      )}

      {deletingUser && (
        <DeleteUserModal
          user={deletingUser}
          onClose={() => setDeletingUser(null)}
          onConfirm={onDeleteUser}
        />
      )}
    </div>
  );
}

function UserFormModal({
  mode,
  user,
  isSelf = false,
  onClose,
  onSubmitCreate,
  onSubmitUpdate,
}: {
  mode: 'create' | 'edit';
  user?: BackofficeUser;
  isSelf?: boolean;
  onClose: () => void;
  onSubmitCreate?: (input: UserCreateInput) => Promise<void>;
  onSubmitUpdate?: (id: number, input: UserUpdateInput) => Promise<void>;
}) {
  const { t, lang } = useI18n();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole>(user?.role ?? 'Gestionnaire');
  const [isActive, setIsActive] = useState(user?.isActive ?? true);
  const [errors, setErrors] = useState<UserValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validation = validateUserForm({
      fullName,
      email,
      password,
      requirePassword: mode === 'create',
      role,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setIsSaving(true);
    try {
      if (mode === 'create' && onSubmitCreate) {
        await onSubmitCreate({
          fullName,
          email,
          password,
          role,
          isActive,
        });
      } else if (mode === 'edit' && user && onSubmitUpdate) {
        await onSubmitUpdate(user.id, {
          fullName,
          email,
          password: password || undefined,
          role,
          isActive,
        });
      }
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer l'utilisateur.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231E19]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E6DDD0] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#F0E9DE] pb-3.5">
          <h3 id="user-modal-title" className="text-lg font-bold text-[#231E19]">
            {mode === 'create'
              ? lang === 'ar'
                ? 'إضافة مستخدم'
                : 'Ajouter un utilisateur'
              : `Modifier ${user?.fullName ?? ''}`}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-[#6F6559] hover:bg-[#F3EDE4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="user-fullname"
              className="mb-1 block text-xs font-semibold text-[#3C332B]"
            >
              Nom complet
            </label>
            <input
              id="user-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ex : Salma Berrada"
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#A57A3B] focus:bg-white focus:outline-none"
            />
            {errors.fullName && (
              <p className="mt-1 text-xs font-medium text-[#C94435]">
                {errors.fullName}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="user-email"
              className="mb-1 block text-xs font-semibold text-[#3C332B]"
            >
              {lang === 'ar' ? 'البريد الإلكتروني / المعرف' : 'Email / Identifiant'}
            </label>
            <input
              id="user-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="salma@embalia.ma"
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm focus:border-[#A57A3B] focus:bg-white focus:outline-none"
            />
            {errors.email && (
              <p className="mt-1 text-xs font-medium text-[#C94435]">
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="user-password"
              className="mb-1 block text-xs font-semibold text-[#3C332B]"
            >
              {mode === 'create'
                ? 'Mot de passe'
                : 'Nouveau mot de passe (optionnel)'}
            </label>
            <div className="relative">
              <input
                id="user-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === 'create'
                    ? 'Minimum 6 caractères'
                    : 'Laisser vide pour ne pas changer'
                }
                className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] py-2.5 pl-3.5 pr-10 text-sm focus:border-[#A57A3B] focus:bg-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label="Afficher ou masquer le mot de passe"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#7D6E5D]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs font-medium text-[#C94435]">
                {errors.password}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="user-role"
                className="mb-1 block text-xs font-semibold text-[#3C332B]"
              >
                Rôle
              </label>
              <select
                id="user-role"
                value={role}
                disabled={isSelf}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3 py-2.5 text-sm disabled:opacity-60"
              >
                {USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex w-full items-center gap-2.5 rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3 py-2.5 text-sm font-medium text-[#231E19]">
                <input
                  type="checkbox"
                  checked={isActive}
                  disabled={isSelf}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#A57A3B]"
                />
                <span>{lang === 'ar' ? 'حساب نشط' : 'Compte actif'}</span>
              </label>
            </div>
          </div>

          {submitError && (
            <p
              role="alert"
              className="rounded-xl bg-[#FDF2F0] px-3 py-2 text-xs font-medium text-[#A93529]"
            >
              {submitError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E1D7C7] bg-white px-4 py-2 text-sm font-semibold text-[#4E453B]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57A3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#8E672F] disabled:opacity-65 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>{isSaving ? t('common.loading') : t('common.save')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteUserModal({
  user,
  onClose,
  onConfirm,
}: {
  user: BackofficeUser;
  onClose: () => void;
  onConfirm: (id: number) => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  const { t } = useI18n();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await onConfirm(user.id);
      onClose();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer l'utilisateur.",
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231E19]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-user-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E6DDD0] bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FCECE9] text-[#B93829]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 id="delete-user-title" className="text-lg font-bold text-[#231E19]">
              Supprimer {user.fullName} ?
            </h3>
            <p className="mt-1 text-sm text-[#6E6256]">
              L&apos;utilisateur <strong className="text-[#231E19]">{user.email}</strong>{' '}
              ne pourra plus se connecter au backoffice Embalia.
            </p>
          </div>
        </div>

        {deleteError && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-[#FDF2F0] px-3 py-2 text-xs font-medium text-[#A93529]"
          >
            {deleteError}
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-xl border border-[#E1D7C7] bg-white px-4 py-2 text-sm font-semibold text-[#4E453B]"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#B93829] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9E2D20]"
          >
            <Trash2 className="h-4 w-4" />
            <span>{deleting ? 'Suppression...' : 'Supprimer'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
