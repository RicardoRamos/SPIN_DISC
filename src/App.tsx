import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { DISC_PROFILES } from './data/discSpinData';
import { AppView, DiscKey, SavedPlaybook, SpinCode } from './types';
import { ExplorerView } from './components/ExplorerView';
import { MatrixView } from './components/MatrixView';
import { DiagnosticView } from './components/DiagnosticView';
import { PlaybookView } from './components/PlaybookView';

const STORAGE_KEY_PLAYBOOKS = 'disc_spin_playbooks_v1';
const STORAGE_KEY_THEME = 'disc_spin_theme_v1';

function createDefaultPlaybook(profile: DiscKey = 'D', index = 1): SavedPlaybook {
  const data = DISC_PROFILES[profile];
  const stages = {} as SavedPlaybook['stages'];
  data.etapas.forEach((et) => {
    stages[et.codigo] = {
      checked: false,
      selectedQuestions: [et.pergunta_exemplo],
      customQuestion: '',
      notes: '',
    };
  });

  return {
    id: `pb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    clientName: index === 1 ? 'Reunião de Descoberta #1' : `Novo Cliente #${index}`,
    company: '',
    profile,
    updatedAt: new Date().toISOString(),
    stages,
  };
}

function loadInitialPlaybooks(): SavedPlaybook[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PLAYBOOKS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [createDefaultPlaybook('D', 1)];
}

function loadInitialDark(): boolean {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY_THEME);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Ignore storage errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'explorer', label: 'Modelo DISC × SPIN' },
  { id: 'matrix', label: 'Matriz Comparativa' },
  { id: 'diagnostic', label: 'Diagnóstico' },
  { id: 'playbook', label: 'Roteiro' },
];

export default function App() {
  const [view, setView] = useState<AppView>('explorer');
  const [selectedProfile, setSelectedProfile] = useState<DiscKey>('D');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);
  const [isDark, setIsDark] = useState<boolean>(loadInitialDark);
  const [playbooks, setPlaybooks] = useState<SavedPlaybook[]>(loadInitialPlaybooks);
  const [activePlaybookId, setActivePlaybookId] = useState<string>(
    () => playbooks[0]?.id ?? '',
  );
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(STORAGE_KEY_THEME, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_PLAYBOOKS, JSON.stringify(playbooks));
    } catch {
      // Ignore storage errors
    }
  }, [playbooks]);

  const showFeedback = (msg: string) => {
    setFeedbackMessage(msg);
    window.setTimeout(() => {
      setFeedbackMessage((cur) => (cur === msg ? null : cur));
    }, 2400);
  };

  const handleCreatePlaybook = (profileKey?: DiscKey) => {
    const targetProfile = profileKey ?? selectedProfile;
    const nextPb = createDefaultPlaybook(targetProfile, playbooks.length + 1);
    setPlaybooks((prev) => [nextPb, ...prev]);
    setActivePlaybookId(nextPb.id);
    setSelectedProfile(targetProfile);
    setView('playbook');
    showFeedback(`Novo roteiro criado para ${DISC_PROFILES[targetProfile].nomeCompleto}.`);
  };

  const handleUpdatePlaybook = (updated: SavedPlaybook) => {
    setPlaybooks((prev) => prev.map((pb) => (pb.id === updated.id ? updated : pb)));
  };

  const handleDeletePlaybook = (id: string) => {
    setPlaybooks((prev) => {
      const remaining = prev.filter((pb) => pb.id !== id);
      if (remaining.length === 0) {
        const fresh = createDefaultPlaybook(selectedProfile, 1);
        setActivePlaybookId(fresh.id);
        return [fresh];
      }
      if (activePlaybookId === id) {
        setActivePlaybookId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleAddQuestionToPlaybook = (
    profileKey: DiscKey,
    stage: SpinCode,
    question: string,
  ) => {
    setPlaybooks((prev) => {
      const targetIdx = prev.findIndex((p) => p.id === activePlaybookId);
      const idx = targetIdx >= 0 ? targetIdx : 0;
      const target = prev[idx];
      if (!target) return prev;

      const stageData = target.stages[stage];
      const alreadyHas = stageData.selectedQuestions.includes(question);
      const updatedQuestions = alreadyHas
        ? stageData.selectedQuestions
        : [...stageData.selectedQuestions, question];

      const nextList = [...prev];
      nextList[idx] = {
        ...target,
        profile: profileKey,
        updatedAt: new Date().toISOString(),
        stages: {
          ...target.stages,
          [stage]: {
            ...stageData,
            selectedQuestions: updatedQuestions,
          },
        },
      };
      return nextList;
    });

    showFeedback(`Pergunta adicionada à etapa ${stage} do roteiro ativo.`);
  };

  const handleInspectFromMatrix = (profile: DiscKey, stageIdx = 0) => {
    setSelectedProfile(profile);
    setActiveStepIdx(stageIdx);
    setView('explorer');
  };

  const handleApplyFromDiagnostic = (profile: DiscKey) => {
    setSelectedProfile(profile);
    setActiveStepIdx(0);
    setView('explorer');
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#111318] transition-colors duration-150 dark:bg-[#0D0F13] dark:text-[#EEF1F6]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E4E6EC] bg-[#F7F8FA]/90 backdrop-blur-md dark:border-[#20242E] dark:bg-[#0D0F13]/90">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-element brand wordmark */}
          <button
            type="button"
            onClick={() => setView('explorer')}
            className="text-lg font-bold tracking-tight text-[#111318] dark:text-white whitespace-nowrap shrink-0"
          >
            DISC × SPIN
          </button>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-6 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#111318] underline decoration-2 underline-offset-8 dark:text-white'
                      : 'text-[#525866] hover:text-[#111318] dark:text-[#9CA3AF] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => handleCreatePlaybook()}
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#111318] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B36] dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white whitespace-nowrap shrink-0"
            >
              Novo roteiro
            </button>
          </div>
        </div>

        {/* Mobile Navigation Strip (visible only < md, compact height) */}
        <nav
          aria-label="Navegação móvel"
          className="flex items-center gap-4 overflow-x-auto border-t border-[#E4E6EC] px-4 py-2 dark:border-[#20242E] md:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#111318] underline decoration-2 underline-offset-4 dark:text-white'
                    : 'text-[#525866] dark:text-[#9CA3AF]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {view === 'explorer' && (
          <ExplorerView
            selectedProfile={selectedProfile}
            onSelectProfile={setSelectedProfile}
            activeStepIdx={activeStepIdx}
            onSelectStep={setActiveStepIdx}
            isDark={isDark}
            onAddQuestionToPlaybook={handleAddQuestionToPlaybook}
            onOpenPlaybook={() => setView('playbook')}
          />
        )}

        {view === 'matrix' && (
          <MatrixView
            selectedProfile={selectedProfile}
            onInspectProfile={handleInspectFromMatrix}
          />
        )}

        {view === 'diagnostic' && (
          <DiagnosticView
            isDark={isDark}
            onApplyProfileToExplorer={handleApplyFromDiagnostic}
            onCreatePlaybookForProfile={(p) => handleCreatePlaybook(p)}
          />
        )}

        {view === 'playbook' && (
          <PlaybookView
            playbooks={playbooks}
            activePlaybookId={activePlaybookId}
            onSelectPlaybook={setActivePlaybookId}
            onCreatePlaybook={handleCreatePlaybook}
            onUpdatePlaybook={handleUpdatePlaybook}
            onDeletePlaybook={handleDeletePlaybook}
          />
        )}
      </main>

      {/* Quiet Toast Feedback */}
      {feedbackMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-40 rounded-xl border border-[#E4E6EC] bg-[#111318] px-4 py-3 text-xs font-medium text-white shadow-lg dark:border-[#313846] dark:bg-[#F1F5F9] dark:text-[#111318]"
        >
          {feedbackMessage}
        </div>
      )}

      {/* Quiet Footer with Theme Switch */}
      <footer className="mt-auto border-t border-[#E4E6EC] dark:border-[#20242E]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#64748B] dark:text-[#94A3B8] sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <span>Modelo Comportamental DISC</span>
            <span aria-hidden="true">·</span>
            <span>Metodologia SPIN Selling</span>
          </div>

          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            className="inline-flex min-h-[34px] items-center gap-2 rounded-lg border border-[#D8DCE4] bg-white px-3 py-1.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] dark:border-[#2E3442] dark:bg-[#15181E] dark:text-[#E2E8F0] dark:hover:bg-[#1E232E] whitespace-nowrap shrink-0"
          >
            {isDark ? (
              <>
                <Sun className="h-3.5 w-3.5" />
                Tema claro
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5" />
                Tema escuro
              </>
            )}
          </button>
        </div>
      </footer>
    </div>
  );
}
