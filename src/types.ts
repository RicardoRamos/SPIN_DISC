export type DiscKey = 'D' | 'I' | 'S' | 'C';

export type SpinCode = 'S' | 'P' | 'I' | 'N';

export type IntensityLevel = 'Baixa' | 'Média' | 'Alta';

export type AppView = 'explorer' | 'matrix' | 'diagnostic' | 'playbook';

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
  label: string;
  detail: string;
  /** X axis: negative = Tarefas (-1), positive = Pessoas (+1) */
  x: number;
  /** Y axis: negative = Ativo (-1, top), positive = Reflexivo (+1, bottom) */
  y: number;
  scores: Record<DiscKey, number>;
}

export interface DiagnosticQuestion {
  id: string;
  contexto: string;
  pergunta: string;
  opcoes: DiagnosticOption[];
}

export interface PlaybookStageNote {
  checked: boolean;
  selectedQuestions: string[];
  customQuestion: string;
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
