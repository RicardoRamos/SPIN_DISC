export type DiscKey = 'D' | 'I' | 'S' | 'C';

export type SpinCode = 'S' | 'P' | 'I' | 'N';

export type IntensityLevel = 'Baixa' | 'Média' | 'Alta';

export type AppModuleKey = 'explorer' | 'matrix' | 'diagnostic' | 'playbook';

export type AppView = AppModuleKey | 'admin';

export const ALL_APP_MODULES: AppModuleKey[] = [
  'diagnostic',
  'explorer',
  'matrix',
  'playbook',
];

export interface BrandSettings {
  brandName: string;
  logoDataUrl: string | null;
}

export const DEFAULT_BRAND_SETTINGS: BrandSettings = {
  brandName: 'Hub Consultivo',
  logoDataUrl: null,
};

export const APP_MODULES_META: Array<{
  key: AppModuleKey;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    key: 'diagnostic',
    label: '1. Diagnóstico',
    shortLabel: 'Diagnóstico',
    description: 'Questionário de 6 sinais com leitura dos eixos comportamentais.',
  },
  {
    key: 'explorer',
    label: '2. Guia de Perfis',
    shortLabel: 'Guia de Perfis',
    description: 'Estudo do quadrante, motivadores e etapas de condução por perfil.',
  },
  {
    key: 'matrix',
    label: '3. Matriz Comparativa',
    shortLabel: 'Matriz',
    description: 'Comparação lado a lado da intensidade em cada etapa da reunião.',
  },
  {
    key: 'playbook',
    label: '4. Roteiro',
    shortLabel: 'Roteiro',
    description: 'Roteiro de reunião, Dicas Inteligentes, Q&A e exportação em PDF.',
  },
];

export type UserRole = 'admin' | 'user';

export type AuthorizationStatus = 'active' | 'revoked';

export type AccessRequestStatus = 'pending' | 'approved' | 'rejected';

export interface AuthorizedUserRecord {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: AuthorizationStatus;
  allowedModules: AppModuleKey[];
  notes: string;
  addedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccessRequestRecord {
  id: string;
  uid: string;
  email: string;
  displayName: string;
  message: string;
  status: AccessRequestStatus;
  reviewedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SpinStageData {
  codigo: SpinCode;
  tituloCurto: string;
  etapa: string;
  intensidade: IntensityLevel;
  nivelNumerico: 1 | 2 | 3;
  objetivo: string;
  pergunta_exemplo: string;
  perguntas_extras: string[];
  evitar: string;
}

export interface SmartStageTip {
  tomDeVoz: string;
  aberturaSugerida: string;
  trocaDeLinguagem: {
    evitarFrase: string;
    usarFrase: string;
  };
  palavrasChave: string[];
  sinalDeAjuste: string;
}

export interface ContextualSmartTip extends SmartStageTip {
  alertaContexto: string | null;
}

export interface DiscProfileData {
  key: DiscKey;
  letra: DiscKey;
  nomeCurto: string;
  nomeCompleto: string;
  nomeSpin: string;
  eixo: string;
  eixoCurto: string;
  ritmo_geral: string;
  resumo: string;
  motivadores: string[];
  estiloComunicacao: string;
  comoLidar: string;
  sinaisObservaveis: string[];
  etapas: SpinStageData[];
  /** Accent styling classes (paired with explicit text labels for accessibility) */
  colors: {
    hexLight: string;
    hexDark: string;
    text: string;
    bgSoft: string;
    borderActive: string;
    barFill: string;
    ring: string;
  };
}

export interface DiagnosticOption {
  id: string;
  profile: DiscKey;
  label: string;
  detail: string;
  scores: Record<DiscKey, number>;
}

export interface DiagnosticQuestion {
  id: string;
  contexto: string;
  pergunta: string;
  opcoes: DiagnosticOption[];
}

export interface DiagnosticAnalysis {
  count: number;
  totalQuestions: number;
  isComplete: boolean;
  totals: Record<DiscKey, number>;
  percentages: Record<DiscKey, number>;
  primary: DiscKey | null;
  tiedProfiles: DiscKey[];
  isTie: boolean;
  secondaryProfiles: DiscKey[];
  isPureProfile: boolean;
  hasOppositeSignals: boolean;
  marker: { x: number; y: number } | null;
  axes: {
    ativoPct: number;
    reflexivoPct: number;
    tarefasPct: number;
    pessoasPct: number;
  };
}

export interface PlaybookQaEntry {
  id: string;
  question: string;
  answer: string;
}

export interface PlaybookStageNote {
  checked: boolean;
  selectedQuestions: string[];
  customQuestion: string;
  customEntries: PlaybookQaEntry[];
  notes: string;
}

export interface SavedPlaybook {
  id: string;
  clientName: string;
  company: string;
  profile: DiscKey;
  updatedAt: string;
  stages: Record<SpinCode, PlaybookStageNote>;
}
