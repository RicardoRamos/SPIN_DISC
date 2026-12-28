import * as XLSX from 'xlsx';
import {
  AccessRequestRecord,
  ALL_APP_MODULES,
  APP_MODULES_META,
  AppModuleKey,
  AuthorizedUserRecord,
  UserRole,
} from '../types';

interface AdminExportInput {
  users: AuthorizedUserRecord[];
  requests: AccessRequestRecord[];
  bootstrapAdminEmail: string;
  brandName: string;
}

interface ConsolidatedRow {
  Origem: string;
  Nome: string;
  'E-mail': string;
  Status: string;
  'Nível': string;
  'Tipo de Liberação': string;
  'Etapas Liberadas': string;
  'Observação / Mensagem': string;
  'Responsável': string;
  'Data de Cadastro': string;
  'Última Atualização': string;
}

function formatDateTimePtBr(iso?: string): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function formatDateSlug(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildBrandSlug(brandName: string): string {
  const clean = (brandName || 'hub-consultivo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'hub-consultivo';
}

/**
 * Neutralizes spreadsheet formula prefixes (=, +, -, @, tab, CR) on untrusted text.
 */
function sanitizeCellText(value: string): string {
  const trimmed = (value ?? '').replace(/\r\n/g, ' ').replace(/[\r\n]/g, ' ').trim();
  if (!trimmed) return '';
  if (/^[=+\-@\t]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

function formatModulesList(modules: AppModuleKey[], role: UserRole): string {
  if (role === 'admin' || ALL_APP_MODULES.every((m) => modules.includes(m))) {
    return APP_MODULES_META.map((m) => m.shortLabel).join(', ');
  }
  return APP_MODULES_META.filter((m) => modules.includes(m.key))
    .map((m) => m.shortLabel)
    .join(', ');
}

function formatReleaseScope(modules: AppModuleKey[], role: UserRole): string {
  if (role === 'admin') return 'Acesso completo (Admin)';
  if (ALL_APP_MODULES.every((m) => modules.includes(m))) {
    return 'Acesso completo (4/4)';
  }
  return `Por etapa (${modules.length}/4)`;
}

function translateRequestStatus(status: AccessRequestRecord['status']): string {
  if (status === 'pending') return 'Pendente';
  if (status === 'approved') return 'Aprovada';
  return 'Recusada';
}

function buildExportDatasets({
  users,
  requests,
  bootstrapAdminEmail,
}: Omit<AdminExportInput, 'brandName'>) {
  const normalizedBootstrap = bootstrapAdminEmail.trim().toLowerCase();
  const managedUsers = users.filter(
    (u) => u.email.trim().toLowerCase() !== normalizedBootstrap,
  );

  // Map latest request message by email to enrich authorized users that came from requests
  const requestByEmail = new Map<string, AccessRequestRecord>();
  requests.forEach((req) => {
    const key = req.email.trim().toLowerCase();
    const existing = requestByEmail.get(key);
    if (!existing || req.updatedAt > existing.updatedAt) {
      requestByEmail.set(key, req);
    }
  });

  const authorizedRows = [
    {
      Nome: 'Administrador Principal',
      'E-mail': normalizedBootstrap,
      Status: 'Ativo',
      'Nível': 'Administrador',
      'Tipo de Liberação': 'Acesso completo permanente',
      'Etapas Liberadas': APP_MODULES_META.map((m) => m.shortLabel).join(', '),
      'Observação': '',
      'Adicionado por': 'Sistema',
      'Data de Cadastro': '—',
      'Última Atualização': '—',
    },
    ...managedUsers.map((u) => ({
      Nome: sanitizeCellText(u.displayName) || '—',
      'E-mail': u.email.trim().toLowerCase(),
      Status: u.status === 'active' ? 'Ativo' : 'Suspenso',
      'Nível': u.role === 'admin' ? 'Administrador' : 'Usuário',
      'Tipo de Liberação': formatReleaseScope(u.allowedModules, u.role),
      'Etapas Liberadas': formatModulesList(u.allowedModules, u.role),
      'Observação': sanitizeCellText(u.notes),
      'Adicionado por': u.addedBy || '—',
      'Data de Cadastro': formatDateTimePtBr(u.createdAt),
      'Última Atualização': formatDateTimePtBr(u.updatedAt),
    })),
  ];

  const requestRows = [...requests]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((r) => ({
      Nome: sanitizeCellText(r.displayName) || '—',
      'E-mail': r.email.trim().toLowerCase(),
      Status: translateRequestStatus(r.status),
      'Equipe / Motivo': sanitizeCellText(r.message),
      'Avaliado por': r.reviewedBy || '—',
      'Data da Solicitação': formatDateTimePtBr(r.createdAt),
      'Última Atualização': formatDateTimePtBr(r.updatedAt),
    }));

  // Consolidated deduplicated list (all authorized users + requesters not yet in authorized list)
  const seenEmails = new Set<string>([normalizedBootstrap]);
  const consolidatedRows: ConsolidatedRow[] = [
    {
      Origem: 'Admin Principal',
      Nome: 'Administrador Principal',
      'E-mail': normalizedBootstrap,
      Status: 'Ativo',
      'Nível': 'Administrador',
      'Tipo de Liberação': 'Acesso completo permanente',
      'Etapas Liberadas': APP_MODULES_META.map((m) => m.shortLabel).join(', '),
      'Observação / Mensagem': '',
      'Responsável': 'Sistema',
      'Data de Cadastro': '—',
      'Última Atualização': '—',
    },
  ];

  managedUsers.forEach((u) => {
    const emailKey = u.email.trim().toLowerCase();
    seenEmails.add(emailKey);
    const matchingReq = requestByEmail.get(emailKey);
    const noteText = sanitizeCellText(u.notes || matchingReq?.message || '');

    consolidatedRows.push({
      Origem: 'Usuário Autorizado',
      Nome: sanitizeCellText(u.displayName || matchingReq?.displayName || '') || '—',
      'E-mail': emailKey,
      Status: u.status === 'active' ? 'Ativo' : 'Suspenso',
      'Nível': u.role === 'admin' ? 'Administrador' : 'Usuário',
      'Tipo de Liberação': formatReleaseScope(u.allowedModules, u.role),
      'Etapas Liberadas': formatModulesList(u.allowedModules, u.role),
      'Observação / Mensagem': noteText,
      'Responsável': u.addedBy || '—',
      'Data de Cadastro': formatDateTimePtBr(u.createdAt),
      'Última Atualização': formatDateTimePtBr(u.updatedAt),
    });
  });

  requests.forEach((r) => {
    const emailKey = r.email.trim().toLowerCase();
    if (seenEmails.has(emailKey)) return;
    seenEmails.add(emailKey);

    consolidatedRows.push({
      Origem: 'Solicitação de Acesso',
      Nome: sanitizeCellText(r.displayName) || '—',
      'E-mail': emailKey,
      Status: translateRequestStatus(r.status),
      'Nível': '—',
      'Tipo de Liberação': r.status === 'pending' ? 'Aguardando aprovação' : 'Não liberado',
      'Etapas Liberadas': 'Diagnóstico (degustação)',
      'Observação / Mensagem': sanitizeCellText(r.message),
      'Responsável': r.reviewedBy || '—',
      'Data de Cadastro': formatDateTimePtBr(r.createdAt),
      'Última Atualização': formatDateTimePtBr(r.updatedAt),
    });
  });

  return { consolidatedRows, authorizedRows, requestRows };
}

function autoFitColumns(rows: Record<string, string>[]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const headers = Object.keys(rows[0]);
  return headers.map((header) => {
    const maxLen = rows.reduce((acc, row) => {
      const val = String(row[header] ?? '');
      return Math.max(acc, val.length);
    }, header.length);
    return { wch: Math.min(Math.max(maxLen + 3, 12), 46) };
  });
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates and downloads a multi-sheet Excel (.xlsx) workbook with all registered users and requests.
 */
export function exportAdminDataToXlsx(input: AdminExportInput): {
  filename: string;
  totalRecords: number;
} {
  const { consolidatedRows, authorizedRows, requestRows } = buildExportDatasets(input);

  const wb = XLSX.utils.book_new();

  const sheetAll = XLSX.utils.json_to_sheet(consolidatedRows);
  sheetAll['!cols'] = autoFitColumns(
    consolidatedRows as unknown as Record<string, string>[],
  );
  XLSX.utils.book_append_sheet(wb, sheetAll, 'Todos os Cadastros');

  const sheetUsers = XLSX.utils.json_to_sheet(authorizedRows);
  sheetUsers['!cols'] = autoFitColumns(authorizedRows);
  XLSX.utils.book_append_sheet(wb, sheetUsers, 'Usuários Autorizados');

  const sheetRequests = XLSX.utils.json_to_sheet(
    requestRows.length > 0
      ? requestRows
      : [
          {
            Nome: 'Nenhuma solicitação registrada',
            'E-mail': '',
            Status: '',
            'Equipe / Motivo': '',
            'Avaliado por': '',
            'Data da Solicitação': '',
            'Última Atualização': '',
          },
        ],
  );
  sheetRequests['!cols'] = autoFitColumns(
    requestRows.length > 0
      ? requestRows
      : [
          {
            Nome: 'Nenhuma solicitação registrada',
            'E-mail': '',
            Status: '',
            'Equipe / Motivo': '',
            'Avaliado por': '',
            'Data da Solicitação': '',
            'Última Atualização': '',
          },
        ],
  );
  XLSX.utils.book_append_sheet(wb, sheetRequests, 'Solicitações');

  const filename = `cadastros-${buildBrandSlug(input.brandName)}-${formatDateSlug()}.xlsx`;
  XLSX.writeFile(wb, filename);

  return { filename, totalRecords: consolidatedRows.length };
}

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  if (/[;"\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates and downloads a UTF-8 (with BOM) semicolon-delimited CSV ready for Excel pt-BR & Google Sheets.
 */
export function exportAdminDataToCsv(input: AdminExportInput): {
  filename: string;
  totalRecords: number;
} {
  const { consolidatedRows } = buildExportDatasets(input);
  const headers = Object.keys(consolidatedRows[0]) as Array<keyof ConsolidatedRow>;

  const lines = [
    headers.map((h) => escapeCsvCell(h)).join(';'),
    ...consolidatedRows.map((row) =>
      headers.map((h) => escapeCsvCell(row[h])).join(';'),
    ),
  ];

  // UTF-8 BOM ensures accents render properly when double-clicked in Microsoft Excel
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
  const filename = `cadastros-${buildBrandSlug(input.brandName)}-${formatDateSlug()}.csv`;
  triggerFileDownload(blob, filename);

  return { filename, totalRecords: consolidatedRows.length };
}
