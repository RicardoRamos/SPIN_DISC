import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  RefreshCw,
  Search,
  Shield,
  ShieldOff,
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
import { AccessRequestRecord, AuthorizedUserRecord, UserRole } from '../types';

interface AdminAccessViewProps {
  currentAdminEmail: string;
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

export const AdminAccessView: React.FC<AdminAccessViewProps> = ({
  currentAdminEmail,
  onNotify,
}) => {
  const [users, setUsers] = useState<AuthorizedUserRecord[]>([]);
  const [requests, setRequests] = useState<AccessRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Add user form state
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [roleInput, setRoleInput] = useState<UserRole>('user');
  const [notesInput, setNotesInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Filters & per-row busy/confirm state
  const [searchTerm, setSearchTerm] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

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

    setSubmitting(true);
    try {
      const saved = await addAuthorizedUser({
        email: cleanEmail,
        displayName: nameInput,
        role: roleInput,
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
      setNotesInput('');
      onNotify(`Acesso liberado para ${saved.email}.`);
    } catch {
      setFormError('Não foi possível salvar este usuário. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveRequest = async (req: AccessRequestRecord, role: UserRole) => {
    setBusyKey(`req-${req.id}`);
    try {
      await approveAccessRequestAtomic({
        request: req,
        role,
        adminEmail: currentAdminEmail,
      });
      await loadAll(true);
      onNotify(
        `${req.email} aprovado como ${role === 'admin' ? 'Administrador' : 'Usuário'}.`,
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
    setBusyKey(`user-${record.id}`);
    try {
      await updateAuthorizedUser(record.id, { role: nextRole });
      setUsers((prev) =>
        prev.map((item) =>
          item.id === record.id
            ? { ...item, role: nextRole, updatedAt: new Date().toISOString() }
            : item,
        ),
      );
      onNotify(
        `${record.email} agora é ${nextRole === 'admin' ? 'Administrador' : 'Usuário'}.`,
      );
    } catch {
      onNotify('Erro ao alterar papel do usuário.');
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
      onNotify(`${record.email} removido da lista de autorizados.`);
    } catch {
      onNotify('Erro ao remover usuário da lista.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header Strip */}
      <section className="flex flex-col justify-between gap-4 border-b border-[#E4E6EC] pb-6 dark:border-[#242933] sm:flex-row sm:items-end">
        <div className="space-y-1.5">
          <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
            Administração · Controle de Acesso
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-[#111318] dark:text-[#F1F5F9]">
            Usuários Autorizados e Solicitações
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

        <button
          type="button"
          disabled={refreshing || loading}
          onClick={() => void loadAll(true)}
          className="inline-flex min-h-[38px] items-center gap-2 self-start rounded-lg border border-[#D8DCE4] bg-white px-3.5 py-2 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] disabled:opacity-50 dark:border-[#2E3442] dark:bg-[#15181E] dark:text-[#E2E8F0] dark:hover:bg-[#1E232E] sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Atualizando...' : 'Atualizar lista'}
        </button>
      </section>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-[#FECACA] bg-[#FDF2F2] px-4 py-3 text-xs text-[#991B1B] dark:border-[#7F1D1D] dark:bg-[#2A1618] dark:text-[#FCA5A5]"
        >
          {loadError}
        </div>
      )}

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
                Adicione o e-mail Google de quem poderá acessar o painel. A liberação entra em vigor imediatamente.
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
                  onChange={(e) => setRoleInput(e.target.value === 'admin' ? 'admin' : 'user')}
                  className="w-full rounded-xl border border-[#D8DCE4] bg-[#FAFBFD] px-3.5 py-2.5 text-sm text-[#111318] outline-none transition-colors focus:border-[#111318] focus:bg-white dark:border-[#2E3442] dark:bg-[#1B1F28] dark:text-[#F1F5F9] dark:focus:border-[#94A3B8] dark:focus:bg-[#222836]"
                >
                  <option value="user">Usuário — usa diagnóstico, matriz e roteiros próprios</option>
                  <option value="admin">Administrador — também gerencia usuários autorizados</option>
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="block text-xs font-medium text-[#525866] dark:text-[#94A3B8]">
                  Observação interna (opcional)
                </span>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={notesInput}
                  onChange={(e) => setNotesInput(e.target.value)}
                  placeholder="Ex.: Equipe comercial Sul"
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
                {submitting ? 'Salvando...' : 'Liberar acesso'}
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
                  Pedidos enviados por pessoas que tentaram entrar com conta Google ainda não autorizada.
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
                              Aprovar como Usuário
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
                  Apenas e-mails com status Ativo podem abrir o painel principal.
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
                      Admin permanente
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

                      {record.notes && (
                        <p className="text-xs leading-relaxed text-[#525866] dark:text-[#9CA3AF]">
                          {record.notes}
                        </p>
                      )}

                      {!isCurrentSelf && (
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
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
