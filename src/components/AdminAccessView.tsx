import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileSpreadsheet,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  ShieldOff,
  SlidersHorizontal,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { BOOTSTRAP_ADMIN_EMAIL } from '../firebase';
import {
  addAuthorizedUser,
  approveAccessRequestAtomic,
  deleteAccessRequest,
  deleteAuthorizedUser,
  isValidEmailFormat,
  listAccessRequests,
  listAuthorizedUsers,
  normalizeEmail,
  rejectAccessRequest,
  updateAuthorizedUser,
} from '../services/firestoreService';
import {
  AccessRequestRecord,
  ALL_APP_MODULES,
  APP_MODULES_META,
  AppModuleKey,
  AuthorizedUserRecord,
  BrandSettings,
  DEFAULT_BRAND_SETTINGS,
  UserRole,
} from '../types';
import { BrandMark } from './BrandMark';
import {
  exportAdminDataToCsv,
  exportAdminDataToXlsx,
} from '../utils/exportAdminUsers';

interface AdminAccessViewProps {
  currentAdminEmail: string;
  brand: BrandSettings;
  onUpdateBrand: (next: BrandSettings) => void;
  onNotify: (message: string) => void;
}

function formatDatePtBr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
}

function isFullAccess(modules: AppModuleKey[]): boolean {
  return ALL_APP_MODULES.every((m) => modules.includes(m));
}

function toggleModuleSelection(
  current: AppModuleKey[],
  key: AppModuleKey,
): AppModuleKey[] {
  const exists = current.includes(key);
  if (exists) {
    // Always keep at least 1 module selected
    if (current.length <= 1) return current;
    return current.filter((m) => m !== key);
  }
  const nextSet = new Set<AppModuleKey>([...current, key]);
  return ALL_APP_MODULES.filter((m) => nextSet.has(m));
}

function formatModulesSummary(modules: AppModuleKey[], role: UserRole): string {
  if (role === 'admin') {
    return 'Acesso completo (todas as etapas + Usuários)';
  }
  if (isFullAccess(modules)) {
    return 'Acesso completo (4/4 etapas)';
  }
  const labels = APP_MODULES_META.filter((m) => modules.includes(m.key)).map(
    (m) => m.shortLabel,
  );
  return `Etapas liberadas (${labels.length}/4): ${labels.join(' · ')}`;
}

interface ModulePickerProps {
  value: AppModuleKey[];
  onChange: (next: AppModuleKey[]) => void;
  compact?: boolean;
}

const ModuleAccessPicker: React.FC<ModulePickerProps> = ({
  value,
  onChange,
  compact = false,
}) => {
  const full = isFullAccess(value);

  return (
    <div className="space-y-3">
      {/* Mode toggle: Full access vs Per-stage */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onChange([...ALL_APP_MODULES])}
          className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-left text-xs font-medium transition-colors ${
            full
              ? 'border-[#111318] bg-[#111318] text-white dark:border-[#F1F5F9] dark:bg-[#F1F5F9] dark:text-[#111318]'
              : 'border-[#D8DCE4] bg-[#FAFBFD] text-[#525866] hover:border-[#94A3B8] hover:text-[#111318] dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#9CA3AF] dark:hover:text-white'
          }`}
        >
          Acesso completo (4/4)
        </button>
        <button
          type="button"
          onClick={() => {
            if (full) {
              onChange(['diagnostic']);
            }
          }}
          className={`min-h-[36px] rounded-lg border px-3 py-1.5 text-left text-xs font-medium transition-colors ${
            !full
              ? 'border-[#111318] bg-[#111318] text-white dark:border-[#F1F5F9] dark:bg-[#F1F5F9] dark:text-[#111318]'
              : 'border-[#D8DCE4] bg-[#FAFBFD] text-[#525866] hover:border-[#94A3B8] hover:text-[#111318] dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#9CA3AF] dark:hover:text-white'
          }`}
        >
          Liberar por etapa
        </button>
      </div>

      {/* Individual Stage Checkboxes */}
      <div
        className={
          compact
            ? 'grid grid-cols-2 gap-2'
            : 'grid grid-cols-1 gap-2 sm:grid-cols-2'
        }
      >
        {APP_MODULES_META.map((mod) => {
          const checked = value.includes(mod.key);
          const isOnlyChecked = checked && value.length === 1;
          return (
            <label
              key={mod.key}
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                checked
                  ? 'border-[#111318]/40 bg-[#F4F6FA] dark:border-[#64748B] dark:bg-[#1E2430]'
                  : 'border-[#E4E6EC] bg-[#FAFBFD] hover:border-[#CBD5E1] dark:border-[#242933] dark:bg-[#181C24] dark:hover:border-[#374151]'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={isOnlyChecked}
                onChange={() => onChange(toggleModuleSelection(value, mod.key))}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#111318] dark:accent-[#F1F5F9]"
              />
              <span className="min-w-0 space-y-0.5">
                <span className="block text-xs font-semibold text-[#111318] dark:text-[#F1F5F9]">
                  {compact ? mod.shortLabel : mod.label}
                </span>
                {!compact && (
                  <span className="block text-[11px] leading-snug text-[#64748B] dark:text-[#94A3B8]">
                    {mod.description}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </div>

      <p className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
        {full
          ? 'Todas as 4 etapas liberadas. Desmarque qualquer etapa acima para personalizar.'
          : 'Pelo menos 1 etapa deve permanecer selecionada.'}
      </p>
    </div>
  );
};

export const AdminAccessView: React.FC<AdminAccessViewProps> = ({
  currentAdminEmail,
  brand,
  onUpdateBrand,
  onNotify,
}) => {
  const [users, setUsers] = useState<AuthorizedUserRecord[]>([]);
  const [requests, setRequests] = useState<AccessRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [brandNameDraft, setBrandNameDraft] = useState(brand.brandName);
  const logoFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setBrandNameDraft(brand.brandName);
  }, [brand.brandName]);

  const handleSaveBrandName = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = brandNameDraft.trim().slice(0, 40) || DEFAULT_BRAND_SETTINGS.brandName;
    onUpdateBrand({ ...brand, brandName: clean });
    setBrandNameDraft(clean);
    onNotify(`Nome da marca atualizado para “${clean}”.`);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      onNotify('Selecione uma imagem válida (PNG, JPG, WEBP ou SVG).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onNotify('Use uma imagem de logo de até 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;

      // Resize raster images onto a crisp 160x160 PNG so localStorage & PDF stay fast
      const img = new Image();
      img.onload = () => {
        const maxSide = 160;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || maxSide) * scale));
        const h = Math.max(1, Math.round((img.height || maxSide) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          onUpdateBrand({ ...brand, logoDataUrl: dataUrl });
          onNotify('Logo atualizado com sucesso.');
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/png');
        onUpdateBrand({ ...brand, logoDataUrl: compressed });
        onNotify('Logo atualizado com sucesso.');
      };
      img.onerror = () => {
        onNotify('Não foi possível ler esta imagem. Tente um arquivo PNG ou JPG.');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Add user form state
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [roleInput, setRoleInput] = useState<UserRole>('user');
  const [modulesInput, setModulesInput] = useState<AppModuleKey[]>([
    ...ALL_APP_MODULES,
  ]);
  const [notesInput, setNotesInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Per-request custom approval modules
  const [requestModulesMap, setRequestModulesMap] = useState<
    Record<string, AppModuleKey[]>
  >({});

  // Inline stage editor for existing users
  const [editingModulesUserId, setEditingModulesUserId] = useState<string | null>(
    null,
  );
  const [editingModulesDraft, setEditingModulesDraft] = useState<AppModuleKey[]>(
    [...ALL_APP_MODULES],
  );

  // Filters & per-row busy/confirm state
  const [searchTerm, setSearchTerm] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(
    null,
  );

  const normalizedAdmin = normalizeEmail(currentAdminEmail);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setLoadError(null);

    try {
      const [userList, reqList] = await Promise.all([
        listAuthorizedUsers(),
        listAccessRequests(),
      ]);
      setUsers(userList);
      setRequests(reqList);
    } catch {
      setLoadError(
        'Não foi possível carregar os registros de acesso. Verifique sua conexão e tente atualizar.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  const sortedRequests = useMemo(() => {
    const order = { pending: 0, rejected: 1, approved: 2 };
    return [...requests].sort((a, b) => {
      const diff = order[a.status] - order[b.status];
      if (diff !== 0) return diff;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [requests]);

  const pendingCount = useMemo(
    () => requests.filter((r) => r.status === 'pending').length,
    [requests],
  );

  const managedUsers = useMemo(
    () => users.filter((u) => normalizeEmail(u.email) !== BOOTSTRAP_ADMIN_EMAIL),
    [users],
  );

  const activeUsersCount = useMemo(
    () => 1 + managedUsers.filter((u) => u.status === 'active').length,
    [managedUsers],
  );

  const revokedUsersCount = useMemo(
    () => managedUsers.filter((u) => u.status === 'revoked').length,
    [managedUsers],
  );

  const filteredUsers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return managedUsers;
    return managedUsers.filter(
      (u) =>
        u.email.toLowerCase().includes(term) ||
        u.displayName.toLowerCase().includes(term) ||
        u.notes.toLowerCase().includes(term),
    );
  }, [managedUsers, searchTerm]);

  const getRequestModules = (reqId: string): AppModuleKey[] =>
    requestModulesMap[reqId] ?? ALL_APP_MODULES;

  const setRequestModules = (reqId: string, next: AppModuleKey[]) => {
    setRequestModulesMap((prev) => ({ ...prev, [reqId]: next }));
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanEmail = normalizeEmail(emailInput);

    if (!isValidEmailFormat(cleanEmail)) {
      setFormError('Informe um endereço de e-mail válido (ex.: nome@empresa.com).');
      return;
    }

    if (cleanEmail === BOOTSTRAP_ADMIN_EMAIL) {
      setFormError('Este e-mail já é o administrador principal com acesso permanente.');
      return;
    }

    const targetModules =
      roleInput === 'admin' ? [...ALL_APP_MODULES] : modulesInput;

    setSubmitting(true);
    try {
      const saved = await addAuthorizedUser({
        email: cleanEmail,
        displayName: nameInput,
        role: roleInput,
        allowedModules: targetModules,
        notes: notesInput,
        adminEmail: currentAdminEmail,
      });

      setUsers((prev) => {
        const filtered = prev.filter((item) => item.id !== saved.id);
        return [saved, ...filtered];
      });
      setEmailInput('');
      setNameInput('');
      setRoleInput('user');
      setModulesInput([...ALL_APP_MODULES]);
      setNotesInput('');
      onNotify(
        `Acesso liberado para ${saved.email} (${
          isFullAccess(saved.allowedModules)
            ? 'acesso completo'
            : `${saved.allowedModules.length} etapa${saved.allowedModules.length === 1 ? '' : 's'}`
        }).`,
      );
    } catch {
      setFormError('Não foi possível salvar este usuário. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveRequest = async (
    req: AccessRequestRecord,
    role: UserRole,
  ) => {
    const selectedMods =
      role === 'admin' ? [...ALL_APP_MODULES] : getRequestModules(req.id);
    setBusyKey(`req-${req.id}`);
    try {
      await approveAccessRequestAtomic({
        request: req,
        role,
        allowedModules: selectedMods,
        adminEmail: currentAdminEmail,
      });
      await loadAll(true);
      onNotify(
        role === 'admin'
          ? `${req.email} aprovado como Administrador (acesso completo).`
          : `${req.email} aprovado (${
              isFullAccess(selectedMods)
                ? 'acesso completo'
                : `${selectedMods.length} etapa${selectedMods.length === 1 ? '' : 's'}`
            }).`,
      );
    } catch {
      onNotify('Erro ao aprovar solicitação. Tente novamente.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRejectRequest = async (req: AccessRequestRecord) => {
    setBusyKey(`req-${req.id}`);
    try {
      await rejectAccessRequest(req.id, currentAdminEmail);
      setRequests((prev) =>
        prev.map((item) =>
          item.id === req.id
            ? {
                ...item,
                status: 'rejected',
                reviewedBy: normalizedAdmin,
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      );
      onNotify(`Solicitação de ${req.email} marcada como recusada.`);
    } catch {
      onNotify('Erro ao recusar solicitação. Tente novamente.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteRequest = async (req: AccessRequestRecord) => {
    setBusyKey(`req-${req.id}`);
    try {
      await deleteAccessRequest(req.id);
      setRequests((prev) => prev.filter((item) => item.id !== req.id));
      onNotify('Registro de solicitação removido.');
    } catch {
      onNotify('Erro ao remover solicitação.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleUserStatus = async (record: AuthorizedUserRecord) => {
    const nextStatus = record.status === 'active' ? 'revoked' : 'active';
    setBusyKey(`user-${record.id}`);
    try {
      await updateAuthorizedUser(record.id, { status: nextStatus });
      setUsers((prev) =>
        prev.map((item) =>
          item.id === record.id
            ? { ...item, status: nextStatus, updatedAt: new Date().toISOString() }
            : item,
        ),
      );
      onNotify(
        nextStatus === 'active'
          ? `Acesso reativado para ${record.email}.`
          : `Acesso suspenso para ${record.email}.`,
      );
    } catch {
      onNotify('Erro ao atualizar status do usuário.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleUserRole = async (record: AuthorizedUserRecord) => {
    const nextRole: UserRole = record.role === 'admin' ? 'user' : 'admin';
    const nextModules =
      nextRole === 'admin' ? [...ALL_APP_MODULES] : record.allowedModules;
    setBusyKey(`user-${record.id}`);
    try {
      await updateAuthorizedUser(record.id, {
        role: nextRole,
        allowedModules: nextModules,
      });
      setUsers((prev) =>
        prev.map((item) =>
          item.id === record.id
            ? {
                ...item,
                role: nextRole,
                allowedModules: nextModules,
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      );
      if (editingModulesUserId === record.id && nextRole === 'admin') {
        setEditingModulesUserId(null);
      }
      onNotify(
        `${record.email} agora é ${nextRole === 'admin' ? 'Administrador (acesso completo)' : 'Usuário'}.`,
      );
    } catch {
      onNotify('Erro ao alterar papel do usuário.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleStartEditModules = (record: AuthorizedUserRecord) => {
    if (editingModulesUserId === record.id) {
      setEditingModulesUserId(null);
      return;
    }
    setEditingModulesUserId(record.id);
    setEditingModulesDraft([...record.allowedModules]);
  };

  const handleSaveUserModules = async (record: AuthorizedUserRecord) => {
    setBusyKey(`user-${record.id}`);
    try {
      await updateAuthorizedUser(record.id, {
        allowedModules: editingModulesDraft,
      });
      setUsers((prev) =>
        prev.map((item) =>
          item.id === record.id
            ? {
                ...item,
                allowedModules: [...editingModulesDraft],
                updatedAt: new Date().toISOString(),
              }
            : item,
        ),
      );
      setEditingModulesUserId(null);
      onNotify(
        `Etapas atualizadas para ${record.email}: ${
          isFullAccess(editingModulesDraft)
            ? 'acesso completo'
            : `${editingModulesDraft.length}/4 etapas`
        }.`,
      );
    } catch {
      onNotify('Erro ao atualizar etapas liberadas.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteUser = async (record: AuthorizedUserRecord) => {
    setBusyKey(`user-${record.id}`);
    try {
      await deleteAuthorizedUser(record.id);
      setUsers((prev) => prev.filter((item) => item.id !== record.id));
      setConfirmDeleteUserId(null);
      if (editingModulesUserId === record.id) {
        setEditingModulesUserId(null);
      }
      onNotify(`${record.email} removido da lista de autorizados.`);
    } catch {
      onNotify('Erro ao remover usuário da lista.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleExportXlsx = () => {
    try {
      const { filename, totalRecords } = exportAdminDataToXlsx({
        users,
        requests,
        bootstrapAdminEmail: BOOTSTRAP_ADMIN_EMAIL,
        brandName: brand.brandName,
      });
      onNotify(
        `Planilha Excel baixada (${totalRecords} registro${totalRecords === 1 ? '' : 's'}): ${filename}`,
      );
    } catch {
      onNotify('Não foi possível gerar a planilha Excel agora.');
    }
  };

  const handleExportCsv = () => {
    try {
      const { filename, totalRecords } = exportAdminDataToCsv({
        users,
        requests,
        bootstrapAdminEmail: BOOTSTRAP_ADMIN_EMAIL,
        brandName: brand.brandName,
      });
      onNotify(
        `Arquivo CSV baixado (${totalRecords} registro${totalRecords === 1 ? '' : 's'}): ${filename}`,
      );
    } catch {
      onNotify('Não foi possível gerar o arquivo CSV agora.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Strip */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#E4E6EC] pb-6 dark:border-[#242933] sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
            Administração · Controle de Acesso por Etapa
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111318] dark:text-[#F1F5F9]">
            Usuários Autorizados e Liberação de Etapas
          </h1>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-[#525866] dark:text-[#94A3B8]">
            <span className="font-medium text-[#0E8A58] dark:text-[#34D399]">
              {activeUsersCount} ativo{activeUsersCount === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {revokedUsersCount} suspenso{revokedUsersCount === 1 ? '' : 's'}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                pendingCount > 0
                  ? 'font-medium text-[#B47610] dark:text-[#FBBF24]'
                  : ''
              }
            >
              {pendingCount} solicitaç{pendingCount === 1 ? 'ão pendente' : 'ões pendentes'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            disabled={loading}
            onClick={handleExportXlsx}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-[#111318] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B36] disabled:opacity-50 dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Baixar Excel (.xlsx)
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={handleExportCsv}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#D8DCE4] bg-white px-3.5 py-2 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] disabled:opacity-50 dark:border-[#2E3442] dark:bg-[#15181E] dark:text-[#E2E8F0] dark:hover:bg-[#1E232E] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Baixar CSV
          </button>

          <button
            type="button"
            disabled={refreshing || loading}
            onClick={() => void loadAll(true)}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#D8DCE4] bg-white px-3.5 py-2 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] disabled:opacity-50 dark:border-[#2E3442] dark:bg-[#15181E] dark:text-[#E2E8F0] dark:hover:bg-[#1E232E] whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Atualizando...' : 'Atualizar'}
          </button>
        </div>
      </section>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FDF2F2] px-4 py-3 text-xs text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#2A1618] dark:text-[#FCA5A5]"
        >
          {loadError}
        </div>
      )}

      {/* Brand Identity & Logo Customization Card */}
      <section className="rounded-2xl border border-[#E4E6EC] bg-white p-5 dark:border-[#242933] dark:bg-[#15181E]">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="font-mono text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              Identidade e Logo do Aplicativo
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-0.5">
              <BrandMark brand={{ ...brand, brandName: brandNameDraft.trim() || brand.brandName }} />
              <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {brand.logoDataUrl ? 'Logo personalizado ativo' : 'Ícone padrão de quadrantes'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleSaveBrandName} className="flex items-center gap-2">
              <label className="sr-only" htmlFor="brand-name-input">
                Nome da marca
              </label>
              <input
                id="brand-name-input"
                type="text"
                maxLength={40}
                value={brandNameDraft}
                onChange={(e) => setBrandNameDraft(e.target.value)}
                placeholder="Nome da sua marca"
                className="w-44 rounded-lg border border-[#D8DCE4] bg-[#FAFBFD] px-3 py-1.5 text-xs text-[#111318] outline-none transition-colors focus:border-[#111318] focus:bg-white dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#F1F5F9] dark:focus:border-[#94A3B8] dark:focus:bg-[#222836]"
              />
              <button
                type="submit"
                className="inline-flex min-h-[34px] items-center rounded-lg bg-[#111318] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#272B36] dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white whitespace-nowrap"
              >
                Salvar nome
              </button>
            </form>

            <input
              ref={logoFileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={handleLogoUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => logoFileInputRef.current?.click()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D8DCE4] bg-white px-3 py-1.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#E2E8F0] dark:hover:bg-[#252B37] whitespace-nowrap"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              {brand.logoDataUrl ? 'Trocar logo' : 'Enviar logo'}
            </button>

            {(brand.logoDataUrl || brand.brandName !== DEFAULT_BRAND_SETTINGS.brandName) && (
              <button
                type="button"
                onClick={() => {
                  onUpdateBrand({ ...DEFAULT_BRAND_SETTINGS });
                  setBrandNameDraft(DEFAULT_BRAND_SETTINGS.brandName);
                  onNotify('Identidade visual restaurada para o padrão.');
                }}
                className="inline-flex min-h-[34px] items-center gap-1 text-xs font-medium text-[#64748B] transition-colors hover:text-[#111318] dark:text-[#94A3B8] dark:hover:text-white whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restaurar padrão
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main 12-Col Grid: Form on Left (5 cols) + Lists on Right (7 cols) */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Authorize New User Form */}
        <section className="lg:col-span-5">
          <div className="rounded-2xl border border-[#E4E6EC] bg-white p-6 dark:border-[#242933] dark:bg-[#15181E]">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#111318] dark:text-[#F1F5F9]">
                <UserPlus className="h-4 w-4 text-[#111318] dark:text-[#E2E8F0]" />
                <span>Autorizar novo e-mail</span>
              </div>
              <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
                Escolha entre liberar acesso completo ou marcar apenas as etapas que esta pessoa poderá usar.
              </p>
            </div>

            <form onSubmit={handleAddUser} className="mt-5 space-y-4">
              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#525866] dark:text-[#94A3B8]">
                  E-mail Google do usuário *
                </span>
                <input
                  type="email"
                  required
                  maxLength={128}
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="colaborador@empresa.com"
                  className="w-full rounded-xl border border-[#D8DCE4] bg-[#FAFBFD] px-3.5 py-2.5 text-sm text-[#111318] outline-none transition-colors focus:border-[#111318] focus:bg-white dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#F1F5F9] dark:focus:border-[#94A3B8] dark:focus:bg-[#222836]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#525866] dark:text-[#94A3B8]">
                  Nome (opcional)
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Ex.: Mariana Costa"
                  className="w-full rounded-xl border border-[#D8DCE4] bg-[#FAFBFD] px-3.5 py-2.5 text-sm text-[#111318] outline-none transition-colors focus:border-[#111318] focus:bg-white dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#F1F5F9] dark:focus:border-[#94A3B8] dark:focus:bg-[#222836]"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#525866] dark:text-[#94A3B8]">
                  Nível de permissão
                </span>
                <select
                  value={roleInput}
                  onChange={(e) => {
                    const nextRole = e.target.value === 'admin' ? 'admin' : 'user';
                    setRoleInput(nextRole);
                    if (nextRole === 'admin') {
                      setModulesInput([...ALL_APP_MODULES]);
                    }
                  }}
                  className="w-full rounded-xl border border-[#D8DCE4] bg-[#FAFBFD] px-3.5 py-2.5 text-sm text-[#111318] outline-none transition-colors focus:border-[#111318] focus:bg-white dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#F1F5F9] dark:focus:border-[#94A3B8] dark:focus:bg-[#222836]"
                >
                  <option value="user">Usuário — acesso completo ou por etapa escolhida</option>
                  <option value="admin">Administrador — acesso completo + gestão de usuários</option>
                </select>
              </label>

              {/* Stage Access Picker */}
              <div className="space-y-2 border-t border-[#E4E6EC] pt-3.5 dark:border-[#242933]">
                <span className="block text-xs font-medium text-[#525866] dark:text-[#94A3B8]">
                  Escopo de liberação
                </span>
                {roleInput === 'admin' ? (
                  <p className="rounded-xl border border-[#E4E6EC] bg-[#FAFBFD] px-3.5 py-2.5 text-xs text-[#525866] dark:border-[#242933] dark:bg-[#1B1F28] dark:text-[#94A3B8]">
                    Administradores sempre recebem <strong>acesso completo</strong> às 4 etapas e ao painel de Usuários.
                  </p>
                ) : (
                  <ModuleAccessPicker
                    value={modulesInput}
                    onChange={setModulesInput}
                  />
                )}
              </div>

              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#525866] dark:text-[#94A3B8]">
                  Observação interna (opcional)
                </span>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Ex.: Turma 2 · acesso inicial ao Diagnóstico"
                  className="w-full resize-y rounded-xl border border-[#D8DCE4] bg-[#FAFBFD] px-3.5 py-2.5 text-sm text-[#111318] outline-none transition-colors focus:border-[#111318] focus:bg-white dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#F1F5F9] dark:focus:border-[#94A3B8] dark:focus:bg-[#222836]"
                />
              </label>

              {formError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#FECACA] bg-[#FDF2F2] px-3.5 py-2 text-xs text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#2A1618] dark:text-[#FCA5A5]"
                >
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#111318] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#272B36] disabled:opacity-50 dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white"
              >
                <UserCheck className="h-4 w-4" />
                {submitting
                  ? 'Salvando...'
                  : roleInput === 'admin' || isFullAccess(modulesInput)
                    ? 'Liberar acesso completo'
                    : `Liberar ${modulesInput.length} etapa${modulesInput.length === 1 ? '' : 's'}`}
              </button>
            </form>
          </div>
        </section>

        {/* Right Column: Pending Requests + Authorized Users */}
        <div className="space-y-8 lg:col-span-7">
          {/* Access Requests Section */}
          <section className="rounded-2xl border border-[#E4E6EC] bg-white p-6 dark:border-[#242933] dark:bg-[#15181E]">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">
                  Solicitações de acesso
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Ao aprovar um pedido, escolha se libera todas as etapas ou apenas etapas específicas.
                </p>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                {requests.length} registro{requests.length === 1 ? '' : 's'}
              </span>
            </div>

            {loading ? (
              <p className="mt-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
                Carregando solicitações...
              </p>
            ) : sortedRequests.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-[#DCE1EA] px-4 py-5 text-xs text-[#64748B] dark:border-[#2B3344] dark:text-[#94A3B8]">
                Nenhuma solicitação de acesso pendente no momento.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[#E4E6EC] dark:divide-[#242933]">
                {sortedRequests.map((req) => {
                  const isBusy = busyKey === `req-${req.id}`;
                  const reqMods = getRequestModules(req.id);
                  const reqFull = isFullAccess(reqMods);

                  return (
                    <li key={req.id} className="space-y-3 py-4 first:pt-2 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="text-sm font-semibold text-[#111318] dark:text-[#F1F5F9]">
                            {req.displayName || req.email}
                          </div>
                          <div className="font-mono text-xs text-[#525866] dark:text-[#94A3B8]">
                            {req.email}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                          <span
                            className={
                              req.status === 'pending'
                                ? 'font-semibold text-[#B47610] dark:text-[#FBBF24]'
                                : req.status === 'approved'
                                  ? 'font-semibold text-[#0E8A58] dark:text-[#34D399]'
                                  : 'font-semibold text-[#C83E2B] dark:text-[#F87171]'
                            }
                          >
                            {req.status === 'pending'
                              ? 'Pendente'
                              : req.status === 'approved'
                                ? 'Aprovada'
                                : 'Recusada'}
                          </span>
                          <span aria-hidden="true" className="text-[#94A3B8]">
                            ·
                          </span>
                          <span className="text-[#64748B] dark:text-[#94A3B8]">
                            {formatDatePtBr(req.updatedAt)}
                          </span>
                        </div>
                      </div>

                      {req.message && (
                        <p className="text-xs leading-relaxed text-[#525866] dark:text-[#CBD5E1]">
                          “{req.message}”
                        </p>
                      )}

                      {req.status === 'pending' && (
                        <div className="rounded-xl border border-[#E4E6EC] bg-[#FAFBFD] p-3.5 dark:border-[#242933] dark:bg-[#181C24]">
                          <div className="mb-2 text-[11px] font-medium text-[#525866] dark:text-[#94A3B8]">
                            Etapas a liberar na aprovação:
                          </div>
                          <ModuleAccessPicker
                            value={reqMods}
                            onChange={(next) => setRequestModules(req.id, next)}
                            compact
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {req.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleApproveRequest(req, 'user')}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#111318] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#272B36] disabled:opacity-50 dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                              {reqFull
                                ? 'Aprovar (Acesso completo)'
                                : `Aprovar (${reqMods.length} etapa${reqMods.length === 1 ? '' : 's'})`}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleApproveRequest(req, 'admin')}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D8DCE4] bg-white px-3 py-1.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] disabled:opacity-50 dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#E2E8F0] dark:hover:bg-[#252B37]"
                            >
                              <Shield className="h-3.5 w-3.5" />
                              Aprovar como Admin
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRejectRequest(req)}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#FECACA] bg-[#FDF2F2] px-3 py-1.5 text-xs font-medium text-[#991B1B] transition-colors hover:bg-[#FEE2E2] disabled:opacity-50 dark:border-[#7F1D1D] dark:bg-[#2A1618] dark:text-[#FCA5A5] dark:hover:bg-[#3A1E21]"
                            >
                              <X className="h-3.5 w-3.5" />
                              Recusar
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteRequest(req)}
                          className="ml-auto inline-flex min-h-[32px] items-center gap-1 text-xs font-medium text-[#64748B] transition-colors hover:text-[#C83E2B] disabled:opacity-50 dark:text-[#94A3B8] dark:hover:text-[#F87171]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Excluir
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Authorized Users List Section */}
          <section className="rounded-2xl border border-[#E4E6EC] bg-white p-6 dark:border-[#242933] dark:bg-[#15181E]">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">
                  Lista de usuários autorizados
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Alterações de etapas ou status entram em vigor em tempo real para o usuário.
                </p>
              </div>

              {managedUsers.length > 0 && (
                <label className="relative block sm:w-56">
                  <span className="sr-only">Buscar usuário por e-mail ou nome</span>
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Filtrar por e-mail..."
                    className="w-full rounded-lg border border-[#D8DCE4] bg-[#FAFBFD] py-1.5 pr-3 pl-8 text-xs text-[#111318] outline-none transition-colors focus:border-[#111318] focus:bg-white dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#F1F5F9] dark:focus:border-[#94A3B8] dark:focus:bg-[#222836]"
                  />
                </label>
              )}
            </div>

            <ul className="mt-4 divide-y divide-[#E4E6EC] dark:divide-[#242933]">
              {/* Permanent Bootstrap Admin Row */}
              <li className="py-4 first:pt-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-[#111318] dark:text-[#F1F5F9]">
                      Administrador Principal
                    </div>
                    <div className="font-mono text-xs text-[#525866] dark:text-[#94A3B8]">
                      {BOOTSTRAP_ADMIN_EMAIL}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="font-semibold text-[#0E8A58] dark:text-[#34D399]">
                      Ativo
                    </span>
                    <span aria-hidden="true" className="text-[#94A3B8]">
                      ·
                    </span>
                    <span className="text-[#111318] dark:text-[#E2E8F0]">
                      Acesso completo permanente
                    </span>
                  </div>
                </div>
              </li>

              {loading ? (
                <li className="py-5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Carregando lista de usuários...
                </li>
              ) : filteredUsers.length === 0 ? (
                <li className="py-5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {searchTerm.trim()
                    ? 'Nenhum usuário encontrado para esse filtro.'
                    : 'Nenhum outro usuário cadastrado ainda. Use o formulário ao lado para liberar novos e-mails.'}
                </li>
              ) : (
                filteredUsers.map((record) => {
                  const isBusy = busyKey === `user-${record.id}`;
                  const isCurrentSelf = normalizeEmail(record.email) === normalizedAdmin;
                  const confirmingDelete = confirmDeleteUserId === record.id;
                  const editingModules = editingModulesUserId === record.id;

                  return (
                    <li key={record.id} className="space-y-2.5 py-4 last:pb-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="text-sm font-semibold text-[#111318] dark:text-[#F1F5F9]">
                            {record.displayName || record.email}
                            {isCurrentSelf && (
                              <span className="ml-2 font-mono text-[11px] font-normal text-[#64748B] dark:text-[#94A3B8]">
                                (sua conta)
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-xs text-[#525866] dark:text-[#94A3B8]">
                            {record.email}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
                          <span
                            className={
                              record.status === 'active'
                                ? 'font-semibold text-[#0E8A58] dark:text-[#34D399]'
                                : 'font-semibold text-[#C83E2B] dark:text-[#F87171]'
                            }
                          >
                            {record.status === 'active' ? 'Ativo' : 'Suspenso'}
                          </span>
                          <span aria-hidden="true" className="text-[#94A3B8]">
                            ·
                          </span>
                          <span className="text-[#111318] dark:text-[#E2E8F0]">
                            {record.role === 'admin' ? 'Administrador' : 'Usuário'}
                          </span>
                          <span aria-hidden="true" className="text-[#94A3B8]">
                            ·
                          </span>
                          <span className="text-[#64748B] dark:text-[#94A3B8]">
                            {formatDatePtBr(record.updatedAt)}
                          </span>
                        </div>
                      </div>

                      {/* Inline Stage Access Summary */}
                      <div className="font-mono text-xs text-[#525866] dark:text-[#CBD5E1]">
                        {formatModulesSummary(record.allowedModules, record.role)}
                      </div>

                      {record.notes && (
                        <p className="text-xs leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                          {record.notes}
                        </p>
                      )}

                      {/* Inline Expandable Stage Editor */}
                      {editingModules && record.role === 'user' && (
                        <div className="space-y-3 rounded-xl border border-[#DCE1EA] bg-[#FAFBFD] p-4 dark:border-[#2B3344] dark:bg-[#181C24]">
                          <div className="text-xs font-semibold text-[#111318] dark:text-[#F1F5F9]">
                            Configurar etapas liberadas para {record.displayName || record.email}
                          </div>
                          <ModuleAccessPicker
                            value={editingModulesDraft}
                            onChange={setEditingModulesDraft}
                          />
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSaveUserModules(record)}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#111318] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#272B36] disabled:opacity-50 dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Salvar etapas
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setEditingModulesUserId(null)}
                              className="inline-flex min-h-[34px] items-center px-2.5 text-xs font-medium text-[#64748B] hover:text-[#111318] dark:text-[#94A3B8] dark:hover:text-white"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      )}

                      {!isCurrentSelf && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          {record.role === 'user' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStartEditModules(record)}
                              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                                editingModules
                                  ? 'border-[#111318] bg-[#111318] text-white dark:border-[#F1F5F9] dark:bg-[#F1F5F9] dark:text-[#111318]'
                                  : 'border-[#D8DCE4] bg-white text-[#111318] hover:bg-[#F1F3F6] dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#E2E8F0] dark:hover:bg-[#252B37]'
                              }`}
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5" />
                              {editingModules ? 'Fechar etapas' : 'Configurar etapas'}
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleUserStatus(record)}
                            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#D8DCE4] bg-white px-2.5 py-1 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] disabled:opacity-50 dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#E2E8F0] dark:hover:bg-[#252B37]"
                          >
                            {record.status === 'active' ? (
                              <>
                                <ShieldOff className="h-3.5 w-3.5 text-[#C83E2B] dark:text-[#F87171]" />
                                Suspender acesso
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5 text-[#0E8A58] dark:text-[#34D399]" />
                                Reativar acesso
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleUserRole(record)}
                            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#D8DCE4] bg-white px-2.5 py-1 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] disabled:opacity-50 dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#E2E8F0] dark:hover:bg-[#252B37]"
                          >
                            <Shield className="h-3.5 w-3.5" />
                            {record.role === 'admin'
                              ? 'Definir como Usuário'
                              : 'Promover a Admin'}
                          </button>

                          {confirmingDelete ? (
                            <div className="ml-auto flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleDeleteUser(record)}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#C83E2B] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#A62E1E] disabled:opacity-50"
                              >
                                Confirmar remoção
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteUserId(null)}
                                className="text-xs font-medium text-[#64748B] hover:text-[#111318] dark:text-[#94A3B8] dark:hover:text-white"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteUserId(record.id)}
                              className="ml-auto inline-flex min-h-[32px] items-center gap-1 text-xs font-medium text-[#64748B] transition-colors hover:text-[#C83E2B] disabled:opacity-50 dark:text-[#94A3B8] dark:hover:text-[#F87171]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remover
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })
              )}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
};
