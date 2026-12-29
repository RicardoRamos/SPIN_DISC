import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, LogIn, LogOut, Moon, Sun } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { DISC_PROFILES } from './data/discSpinData';
import { auth, BOOTSTRAP_ADMIN_EMAIL, googleProvider } from './firebase';
import {
  createUserPlaybook,
  deleteUserPlaybook,
  fetchOwnAccessRequest,
  fetchUserDiagnostic,
  listUserPlaybooks,
  normalizeEmail,
  saveUserDiagnostic,
  submitOwnAccessRequest,
  subscribeToOwnAuthorization,
  updateUserPlaybook,
} from './services/firestoreService';
import {
  AccessRequestRecord,
  ALL_APP_MODULES,
  AppModuleKey,
  AppView,
  AuthorizedUserRecord,
  BrandSettings,
  DEFAULT_BRAND_SETTINGS,
  DiscKey,
  SavedPlaybook,
  SpinCode,
} from './types';
import { ExplorerView } from './components/ExplorerView';
import { MatrixView } from './components/MatrixView';
import { DiagnosticView } from './components/DiagnosticView';
import { PlaybookView } from './components/PlaybookView';
import { LandingView } from './components/LandingView';
import { AccessDeniedView } from './components/AccessDeniedView';
import { AdminAccessView } from './components/AdminAccessView';
import { LockedModuleView } from './components/LockedModuleView';
import { BrandMark, DEFAULT_FAVICON_URL } from './components/BrandMark';

const STORAGE_KEY_THEME = 'disc_spin_theme_v1';
const STORAGE_KEY_BRAND = 'app_brand_settings_v1';
const TASTING_MODULE: AppModuleKey = 'diagnostic';

function createDefaultPlaybook(
  profile: DiscKey = 'D',
  index = 1,
  contextNote?: string,
): SavedPlaybook {
  const data = DISC_PROFILES[profile];
  const stages = {} as SavedPlaybook['stages'];
  data.etapas.forEach((et) => {
    stages[et.codigo] = {
      checked: false,
      selectedQuestions: [et.pergunta_exemplo],
      customQuestion: '',
      customEntries: [],
      notes: et.codigo === 'S' && contextNote ? contextNote : '',
    };
  });

  return {
    id: `pb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    clientName: contextNote
      ? `Diagnóstico · ${data.nomeCurto} #${index}`
      : index === 1
        ? 'Reunião de Descoberta #1'
        : `Novo Cliente #${index}`,
    company: '',
    profile,
    updatedAt: new Date().toISOString(),
    stages,
  };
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

function loadInitialBrand(): BrandSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_BRAND);
    if (!raw) return DEFAULT_BRAND_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BrandSettings>;
    return {
      brandName:
        typeof parsed.brandName === 'string' && parsed.brandName.trim().length > 0
          ? parsed.brandName.trim()
          : DEFAULT_BRAND_SETTINGS.brandName,
      logoDataUrl:
        typeof parsed.logoDataUrl === 'string' && parsed.logoDataUrl.startsWith('data:image/')
          ? parsed.logoDataUrl
          : null,
    };
  } catch {
    return DEFAULT_BRAND_SETTINGS;
  }
}

const BASE_NAV_ITEMS: Array<{ id: AppModuleKey; label: string }> = [
  { id: 'diagnostic', label: '1. Diagnóstico' },
  { id: 'explorer', label: '2. Guia de Perfis' },
  { id: 'matrix', label: '3. Matriz Comparativa' },
  { id: 'playbook', label: '4. Roteiro' },
];

export default function App() {
  // Theme & Brand state
  const [isDark, setIsDark] = useState<boolean>(loadInitialDark);
  const [brand, setBrand] = useState<BrandSettings>(loadInitialBrand);

  // Firebase Authentication & Authorization state
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [authCheckReady, setAuthCheckReady] = useState<boolean>(false);
  const [authRecord, setAuthRecord] = useState<AuthorizedUserRecord | null>(null);
  const [ownAccessRequest, setOwnAccessRequest] = useState<AccessRequestRecord | null>(null);
  const [viewingLanding, setViewingLanding] = useState<boolean>(false);
  const [tastingActive, setTastingActive] = useState<boolean>(false);

  // Workspace navigation & domain state
  const [view, setView] = useState<AppView>('diagnostic');
  const [selectedProfile, setSelectedProfile] = useState<DiscKey>('D');
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);

  const [playbooks, setPlaybooks] = useState<SavedPlaybook[]>(() => [
    createDefaultPlaybook('D', 1),
  ]);
  const [activePlaybookId, setActivePlaybookId] = useState<string>(
    () => playbooks[0]?.id ?? '',
  );
  const [diagnosticState, setDiagnosticState] = useState<{
    answers: Record<string, string>;
    preferredTieProfile: DiscKey | null;
  }>({ answers: {}, preferredTieProfile: null });
  const [cloudDataLoading, setCloudDataLoading] = useState<boolean>(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Debounce timer refs for quota-safe cloud writes
  const playbookTimersRef = useRef<Map<string, number>>(new Map());
  const diagnosticTimerRef = useRef<number | null>(null);
  const loadedPlaybooksUidRef = useRef<string | null>(null);
  const loadedDiagnosticUidRef = useRef<string | null>(null);
  const initialViewSyncedUidRef = useRef<string | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  const clearPendingCloudTimers = useCallback(() => {
    playbookTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    playbookTimersRef.current.clear();
    if (diagnosticTimerRef.current !== null) {
      window.clearTimeout(diagnosticTimerRef.current);
      diagnosticTimerRef.current = null;
    }
  }, []);

  const showFeedback = useCallback((msg: string) => {
    setFeedbackMessage(msg);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackMessage((cur) => (cur === msg ? null : cur));
      feedbackTimerRef.current = null;
    }, 2800);
  }, []);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(STORAGE_KEY_THEME, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Brand persistence, browser tab title & dynamic favicon sync
  useEffect(() => {
    const label = brand.brandName.trim() || DEFAULT_BRAND_SETTINGS.brandName;
    document.title = `${label} — Guia Tático de Vendas Consultivas`;

    let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    if (brand.logoDataUrl) {
      iconLink.type = 'image/png';
      iconLink.href = brand.logoDataUrl;
    } else {
      iconLink.type = 'image/svg+xml';
      iconLink.href = DEFAULT_FAVICON_URL;
    }

    try {
      window.localStorage.setItem(STORAGE_KEY_BRAND, JSON.stringify(brand));
    } catch {
      // Ignore storage quota errors
    }
  }, [brand]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      clearPendingCloudTimers();
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, [clearPendingCloudTimers]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        clearPendingCloudTimers();
        loadedPlaybooksUidRef.current = null;
        loadedDiagnosticUidRef.current = null;
        initialViewSyncedUidRef.current = null;
        setAuthRecord(null);
        setAuthCheckReady(true);
        setOwnAccessRequest(null);
        setViewingLanding(false);
      } else {
        setAuthCheckReady(false);
      }
    });
    return () => unsubscribe();
  }, [clearPendingCloudTimers]);

  const normalizedUserEmail = user?.email ? normalizeEmail(user.email) : '';
  const isBootstrapAdmin = Boolean(
    user &&
      user.emailVerified !== false &&
      normalizedUserEmail === BOOTSTRAP_ADMIN_EMAIL,
  );

  // Real-time authorization watcher for the signed-in user's own allowlist doc
  useEffect(() => {
    if (!authReady || !user) return;
    if (!user.email || user.emailVerified === false) {
      setAuthRecord(null);
      setAuthCheckReady(true);
      return;
    }

    if (isBootstrapAdmin) {
      setAuthCheckReady(true);
    }

    const unsubscribe = subscribeToOwnAuthorization(
      user.email,
      (record) => {
        setAuthRecord(record);
        setAuthCheckReady(true);
      },
      () => {
        setAuthRecord(null);
        setAuthCheckReady(true);
      },
    );

    return () => unsubscribe();
  }, [authReady, user, isBootstrapAdmin]);

  const isAdmin =
    isBootstrapAdmin ||
    (authRecord?.status === 'active' && authRecord?.role === 'admin');
  const isAuthorized = isAdmin || authRecord?.status === 'active';
  const isRevoked = !isBootstrapAdmin && authRecord?.status === 'revoked';

  const allowedModules = useMemo<AppModuleKey[]>(() => {
    if (isAdmin) return ALL_APP_MODULES;
    if (authRecord?.status === 'active') {
      return authRecord.allowedModules.length > 0
        ? authRecord.allowedModules
        : ALL_APP_MODULES;
    }
    return [];
  }, [isAdmin, authRecord]);

  // Visible unlocked stages (includes Diagnóstico tasting stage for guests & pending-approval accounts)
  const unlockedModules = useMemo<AppModuleKey[]>(() => {
    if (user && isAuthorized) return allowedModules;
    if (!isRevoked) return [TASTING_MODULE];
    return [];
  }, [user, isAuthorized, allowedModules, isRevoked]);

  const canAccessModule = useCallback(
    (mod: AppModuleKey) => isAdmin || allowedModules.includes(mod),
    [isAdmin, allowedModules],
  );

  const isStageUnlockedInWorkspace = useCallback(
    (mod: AppModuleKey) => unlockedModules.includes(mod),
    [unlockedModules],
  );

  const canAccessPlaybook = Boolean(user && isAuthorized && canAccessModule('playbook'));
  const canAccessDiagnostic = Boolean(user && isAuthorized && canAccessModule('diagnostic'));

  // Never allow non-admins to stay on Admin view
  useEffect(() => {
    if (view === 'admin' && !isAdmin) {
      setView(unlockedModules[0] ?? TASTING_MODULE);
    }
  }, [view, isAdmin, unlockedModules]);

  // On initial login of an authorized user, land them on their first permitted stage once
  useEffect(() => {
    if (!authReady || !authCheckReady || !user || !isAuthorized) return;
    if (initialViewSyncedUidRef.current === user.uid) return;
    initialViewSyncedUidRef.current = user.uid;
    if (view !== 'admin' && !allowedModules.includes(view) && allowedModules.length > 0) {
      setView(allowedModules[0]);
    }
  }, [authReady, authCheckReady, user, isAuthorized, allowedModules, view]);

  // Load existing access request when signed in and not yet authorized
  useEffect(() => {
    if (!authReady || !authCheckReady || !user?.email || isAuthorized || isRevoked) {
      return;
    }

    let cancelled = false;
    void fetchOwnAccessRequest(user.email)
      .then((req) => {
        if (!cancelled) {
          setOwnAccessRequest(req);
        }
      })
      .catch(() => {
        // Non-blocking: user can still submit a request
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, authCheckReady, user, isAuthorized, isRevoked]);

  // Load user's cloud playbooks only when authorized AND playbook stage is enabled
  useEffect(() => {
    if (!authReady || !authCheckReady || !user || !isAuthorized || !canAccessPlaybook) {
      if (!isAuthorized || !canAccessPlaybook) {
        loadedPlaybooksUidRef.current = null;
      }
      return;
    }

    if (loadedPlaybooksUidRef.current === user.uid) return;
    loadedPlaybooksUidRef.current = user.uid;

    let cancelled = false;
    setCloudDataLoading(true);

    void listUserPlaybooks(user.uid)
      .then(async (cloudPlaybooks) => {
        if (cancelled) return;
        if (cloudPlaybooks.length > 0) {
          setPlaybooks(cloudPlaybooks);
          setActivePlaybookId(cloudPlaybooks[0].id);
        } else {
          const initialPb = createDefaultPlaybook('D', 1);
          setPlaybooks([initialPb]);
          setActivePlaybookId(initialPb.id);
          await createUserPlaybook(user.uid, initialPb);
        }
      })
      .catch(() => {
        if (!cancelled) {
          showFeedback('Não foi possível sincronizar seus roteiros na nuvem agora.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCloudDataLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, authCheckReady, user, isAuthorized, canAccessPlaybook, showFeedback]);

  // Load user's cloud diagnostic state only when authorized AND diagnostic stage is enabled
  useEffect(() => {
    if (!authReady || !authCheckReady || !user || !isAuthorized || !canAccessDiagnostic) {
      if (!isAuthorized || !canAccessDiagnostic) {
        loadedDiagnosticUidRef.current = null;
      }
      return;
    }

    if (loadedDiagnosticUidRef.current === user.uid) return;
    loadedDiagnosticUidRef.current = user.uid;

    let cancelled = false;

    void fetchUserDiagnostic(user.uid)
      .then((cloudDiagnostic) => {
        if (cancelled) return;
        if (cloudDiagnostic) {
          setDiagnosticState(cloudDiagnostic);
        } else {
          setDiagnosticState({ answers: {}, preferredTieProfile: null });
        }
      })
      .catch(() => {
        if (!cancelled) {
          showFeedback('Não foi possível sincronizar seu diagnóstico na nuvem agora.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, authCheckReady, user, isAuthorized, canAccessDiagnostic, showFeedback]);

  // Always show all 4 stages so locked stages display a padlock and act as upgrade triggers
  const navItems = useMemo<
    Array<{ id: AppView; label: string; locked: boolean }>
  >(() => {
    const stageItems = BASE_NAV_ITEMS.map((item) => ({
      id: item.id as AppView,
      label: item.label,
      locked: !unlockedModules.includes(item.id),
    }));
    if (user && isAdmin) {
      return [...stageItems, { id: 'admin', label: 'Usuários', locked: false }];
    }
    return stageItems;
  }, [unlockedModules, user, isAdmin]);

  // Auth actions
  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setViewingLanding(false);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: string }).code)
          : '';
      const rawMessage = error instanceof Error ? error.message : '';
      const currentHost = window.location.hostname;

      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        setAuthError(null);
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'O navegador bloqueou a janela de login do Google. Libere pop-ups para este site e tente novamente.',
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Domínio não autorizado no Firebase Auth (${currentHost}). Adicione exatamente "${currentHost}" em Authentication → Configurações → Domínios autorizados no projeto gen-lang-client-0632848350.`,
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'O login com Google ainda não está ativado no Firebase. Ative o provedor Google em Authentication → Sign-in method.',
        );
      } else if (code === 'auth/configuration-not-found') {
        setAuthError(
          'Authentication ainda não foi inicializado no projeto Firebase. Abra Authentication no console e clique em Começar.',
        );
      } else {
        setAuthError(
          `Não foi possível concluir o login com Google (${code || rawMessage || 'erro desconhecido'}).`,
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    clearPendingCloudTimers();
    loadedPlaybooksUidRef.current = null;
    loadedDiagnosticUidRef.current = null;
    initialViewSyncedUidRef.current = null;
    try {
      await signOut(auth);
      setView('diagnostic');
      setViewingLanding(false);
      setTastingActive(false);
      setPlaybooks([createDefaultPlaybook('D', 1)]);
      setDiagnosticState({ answers: {}, preferredTieProfile: null });
    } catch {
      showFeedback('Não foi possível encerrar a sessão. Tente novamente.');
    }
  };

  const handleSubmitAccessRequest = async (displayName: string, message: string) => {
    if (!user?.email) return;
    const saved = await submitOwnAccessRequest({
      uid: user.uid,
      email: user.email,
      displayName,
      message,
      existingStatus: ownAccessRequest?.status ?? null,
    });
    setOwnAccessRequest(saved);
  };

  // Playbook cloud-synced mutations
  const schedulePlaybookCloudSave = useCallback(
    (updated: SavedPlaybook) => {
      if (!user || !isAuthorized || !canAccessPlaybook) return;
      const existingTimer = playbookTimersRef.current.get(updated.id);
      if (existingTimer !== undefined) {
        window.clearTimeout(existingTimer);
      }
      const uid = user.uid;
      const timerId = window.setTimeout(() => {
        playbookTimersRef.current.delete(updated.id);
        void updateUserPlaybook(uid, updated).catch(() => {
          showFeedback('Falha ao salvar alterações do roteiro na nuvem.');
        });
      }, 1200);
      playbookTimersRef.current.set(updated.id, timerId);
    },
    [user, isAuthorized, canAccessPlaybook, showFeedback],
  );

  const scheduleDiagnosticCloudSave = useCallback(
    (nextState: { answers: Record<string, string>; preferredTieProfile: DiscKey | null }) => {
      if (!user || !isAuthorized || !canAccessDiagnostic) return;
      if (diagnosticTimerRef.current !== null) {
        window.clearTimeout(diagnosticTimerRef.current);
      }
      const uid = user.uid;
      diagnosticTimerRef.current = window.setTimeout(() => {
        diagnosticTimerRef.current = null;
        void saveUserDiagnostic(uid, nextState).catch(() => {
          showFeedback('Falha ao sincronizar o diagnóstico na nuvem.');
        });
      }, 1000);
    },
    [user, isAuthorized, canAccessDiagnostic, showFeedback],
  );

  const handleCreatePlaybook = (profileKey?: DiscKey, contextNote?: string) => {
    if (!canAccessPlaybook) {
      setView('playbook');
      return;
    }
    const targetProfile = profileKey ?? selectedProfile;
    const nextPb = createDefaultPlaybook(
      targetProfile,
      playbooks.length + 1,
      contextNote,
    );
    setPlaybooks((prev) => [nextPb, ...prev]);
    setActivePlaybookId(nextPb.id);
    setSelectedProfile(targetProfile);
    setView('playbook');
    showFeedback(`Novo roteiro criado para ${DISC_PROFILES[targetProfile].nomeCompleto}.`);

    if (user && isAuthorized) {
      void createUserPlaybook(user.uid, nextPb).catch(() => {
        showFeedback('Não foi possível salvar o novo roteiro na nuvem.');
      });
    }
  };

  const handleOpenPlaybookForProfile = (profileKey: DiscKey) => {
    if (!canAccessPlaybook) {
      setView('playbook');
      return;
    }
    const matching = playbooks.find((pb) => pb.profile === profileKey);
    if (matching) {
      setActivePlaybookId(matching.id);
      setView('playbook');
      return;
    }
    handleCreatePlaybook(profileKey);
  };

  const handleUpdatePlaybook = (updated: SavedPlaybook) => {
    setPlaybooks((prev) => prev.map((pb) => (pb.id === updated.id ? updated : pb)));
    schedulePlaybookCloudSave(updated);
  };

  const handleDeletePlaybook = (id: string) => {
    const pendingTimer = playbookTimersRef.current.get(id);
    if (pendingTimer !== undefined) {
      window.clearTimeout(pendingTimer);
      playbookTimersRef.current.delete(id);
    }

    if (user && isAuthorized) {
      void deleteUserPlaybook(user.uid, id).catch(() => {
        showFeedback('Não foi possível remover o roteiro da nuvem.');
      });
    }

    const remaining = playbooks.filter((pb) => pb.id !== id);
    if (remaining.length === 0) {
      const fresh = createDefaultPlaybook(selectedProfile, 1);
      setPlaybooks([fresh]);
      setActivePlaybookId(fresh.id);
      if (user && isAuthorized) {
        void createUserPlaybook(user.uid, fresh).catch(() => {
          // Non-blocking fallback
        });
      }
      return;
    }

    setPlaybooks(remaining);
    if (activePlaybookId === id) {
      setActivePlaybookId(remaining[0].id);
    }
  };

  const handleAddQuestionToPlaybook = (
    _profileKey: DiscKey,
    stage: SpinCode,
    question: string,
  ) => {
    if (!canAccessPlaybook) {
      setView('playbook');
      return;
    }
    const targetIdx = playbooks.findIndex((p) => p.id === activePlaybookId);
    const idx = targetIdx >= 0 ? targetIdx : 0;
    const target = playbooks[idx];
    if (!target) return;

    const stageData = target.stages[stage];
    if (stageData.selectedQuestions.includes(question)) {
      showFeedback(`Esta pergunta já está na etapa ${stage} do roteiro ativo.`);
      return;
    }

    const updatedTarget: SavedPlaybook = {
      ...target,
      updatedAt: new Date().toISOString(),
      stages: {
        ...target.stages,
        [stage]: {
          ...stageData,
          selectedQuestions: [...stageData.selectedQuestions, question],
        },
      },
    };

    setPlaybooks((prev) =>
      prev.map((pb) => (pb.id === updatedTarget.id ? updatedTarget : pb)),
    );
    schedulePlaybookCloudSave(updatedTarget);
    showFeedback(
      `Pergunta adicionada à etapa ${stage} de “${target.clientName || 'Roteiro ativo'}”.`,
    );
  };

  const handleSelectDiagnosticOption = (questionId: string, optionId: string) => {
    setDiagnosticState((prev) => {
      const nextAnswers = { ...prev.answers };
      if (nextAnswers[questionId] === optionId) {
        delete nextAnswers[questionId];
      } else {
        nextAnswers[questionId] = optionId;
      }
      const nextState = {
        answers: nextAnswers,
        preferredTieProfile: null,
      };
      scheduleDiagnosticCloudSave(nextState);
      return nextState;
    });
  };

  const handleSelectDiagnosticTieProfile = (profile: DiscKey) => {
    setDiagnosticState((prev) => {
      const nextState = {
        ...prev,
        preferredTieProfile: profile,
      };
      scheduleDiagnosticCloudSave(nextState);
      return nextState;
    });
  };

  const handleResetDiagnostic = () => {
    const nextState = {
      answers: {},
      preferredTieProfile: null,
    };
    setDiagnosticState(nextState);
    scheduleDiagnosticCloudSave(nextState);
  };

  const handleInspectFromMatrix = (profile: DiscKey, stageIdx = 0) => {
    if (!isStageUnlockedInWorkspace('explorer')) {
      setView('explorer');
      return;
    }
    setSelectedProfile(profile);
    setActiveStepIdx(stageIdx);
    setView('explorer');
  };

  const handleApplyFromDiagnostic = (profile: DiscKey) => {
    if (!isStageUnlockedInWorkspace('explorer')) {
      setView('explorer');
      return;
    }
    setSelectedProfile(profile);
    setActiveStepIdx(0);
    setView('explorer');
  };

  const handleStartFreeTasting = () => {
    setTastingActive(true);
    setViewingLanding(false);
    setView(TASTING_MODULE);
  };

  // 1. Initial authentication / allowlist verification loading screen
  if (!authReady || (user && !authCheckReady)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA] px-4 text-[#111318] dark:bg-[#0D0F13] dark:text-[#EEF1F6]">
        <div className="flex flex-col items-center gap-2.5 text-center">
          <BrandMark brand={brand} />
          <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
            Verificando credenciais de acesso...
          </p>
        </div>
      </div>
    );
  }

  // 2. Public Landing Page (signed out & not tasting, OR explicitly opened via "Apresentação")
  if ((!user && !tastingActive) || viewingLanding) {
    return (
      <LandingView
        brand={brand}
        isDark={isDark}
        onToggleDark={() => setIsDark((d) => !d)}
        onSignIn={handleSignIn}
        onTryFreeTasting={handleStartFreeTasting}
        isSigningIn={isSigningIn}
        authError={authError}
        isAuthorizedSession={Boolean(user && isAuthorized)}
        onEnterApp={() => setViewingLanding(false)}
      />
    );
  }

  // 3. Explicitly suspended accounts remain blocked on AccessDeniedView
  if (user && isRevoked) {
    return (
      <AccessDeniedView
        brand={brand}
        userEmail={user.email ?? 'conta sem e-mail'}
        userDisplayName={user.displayName ?? ''}
        isRevoked={true}
        existingRequest={ownAccessRequest}
        onSubmitRequest={handleSubmitAccessRequest}
        onSignOut={handleSignOut}
        onBackToLanding={() => setViewingLanding(true)}
      />
    );
  }

  const lockedMode: 'guest' | 'pending_auth' | 'partial_access' = !user
    ? 'guest'
    : !isAuthorized
      ? 'pending_auth'
      : 'partial_access';

  const lockedModuleKey: AppModuleKey | null =
    view !== 'admin' && !isStageUnlockedInWorkspace(view) ? view : null;

  // 4. Workspace (Full Access, Partial Access with Padlocks, or Free Tasting Mode)
  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#111318] transition-colors duration-150 dark:bg-[#0D0F13] dark:text-[#EEF1F6]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E4E6EC] bg-[#F7F8FA]/90 backdrop-blur-md dark:border-[#20242E] dark:bg-[#0D0F13]/90">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-element brand mark */}
          <button
            type="button"
            onClick={() => setView(unlockedModules[0] ?? TASTING_MODULE)}
            className="shrink-0 transition-opacity hover:opacity-85"
          >
            <BrandMark brand={brand} />
          </button>

          {/* Zone 2: Concise single-line text nav links with padlocks on locked stages */}
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-5 lg:gap-6 md:flex"
          >
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  title={
                    item.locked
                      ? `${item.label} — requer liberação`
                      : item.label
                  }
                  className={`inline-flex items-center gap-1.5 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#111318] underline decoration-2 underline-offset-8 dark:text-white'
                      : item.locked
                        ? 'text-[#64748B] hover:text-[#111318] dark:text-[#7B8494] dark:hover:text-white'
                        : 'text-[#525866] hover:text-[#111318] dark:text-[#9CA3AF] dark:hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.locked && (
                    <Lock
                      className="h-3.5 w-3.5 shrink-0 opacity-75"
                      aria-label="Etapa bloqueada"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 contextual primary action */}
          <div className="shrink-0">
            {canAccessPlaybook ? (
              <button
                type="button"
                onClick={() => handleCreatePlaybook()}
                className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-[#111318] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B36] dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white whitespace-nowrap shrink-0"
              >
                Novo roteiro
              </button>
            ) : !user ? (
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void handleSignIn()}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#111318] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B36] disabled:opacity-60 dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5" />
                {isSigningIn ? 'Entrando...' : 'Entrar com Google'}
              </button>
            ) : !isAuthorized ? (
              <button
                type="button"
                onClick={() => setView('playbook')}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#111318] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#272B36] dark:bg-[#F1F5F9] dark:text-[#111318] dark:hover:bg-white whitespace-nowrap shrink-0"
              >
                <Lock className="h-3.5 w-3.5" />
                Solicitar acesso
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setView('playbook')}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#D8DCE4] bg-white px-3.5 py-2 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] dark:border-[#2E3442] dark:bg-[#15181E] dark:text-[#E2E8F0] dark:hover:bg-[#1E232E] whitespace-nowrap shrink-0"
              >
                <Lock className="h-3.5 w-3.5 opacity-75" />
                Roteiro bloqueado
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation Strip (visible only < md, compact height) */}
        <nav
          aria-label="Navegação móvel"
          className="flex items-center gap-4 overflow-x-auto border-t border-[#E4E6EC] px-4 py-2 dark:border-[#20242E] md:hidden"
        >
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`inline-flex items-center gap-1 py-1 text-xs font-medium whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#111318] underline decoration-2 underline-offset-4 dark:text-white'
                    : item.locked
                      ? 'text-[#64748B] dark:text-[#7B8494]'
                      : 'text-[#525866] dark:text-[#9CA3AF]'
                }`}
              >
                <span>{item.label}</span>
                {item.locked && <Lock className="h-3 w-3 shrink-0 opacity-75" />}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {lockedModuleKey ? (
          <LockedModuleView
            moduleKey={lockedModuleKey}
            mode={lockedMode}
            unlockedModules={unlockedModules}
            onGoToUnlockedModule={(mod) => setView(mod)}
            onSignIn={handleSignIn}
            isSigningIn={isSigningIn}
            authError={authError}
            userEmail={user?.email ?? ''}
            userDisplayName={user?.displayName ?? ''}
            existingRequest={ownAccessRequest}
            onSubmitRequest={handleSubmitAccessRequest}
          />
        ) : (
          <>
            {view === 'explorer' && isStageUnlockedInWorkspace('explorer') && (
              <ExplorerView
                selectedProfile={selectedProfile}
                onSelectProfile={setSelectedProfile}
                activeStepIdx={activeStepIdx}
                onSelectStep={setActiveStepIdx}
                isDark={isDark}
                onAddQuestionToPlaybook={handleAddQuestionToPlaybook}
                onOpenPlaybook={handleOpenPlaybookForProfile}
                onNotify={showFeedback}
              />
            )}

            {view === 'matrix' && isStageUnlockedInWorkspace('matrix') && (
              <MatrixView
                selectedProfile={selectedProfile}
                onInspectProfile={handleInspectFromMatrix}
              />
            )}

            {view === 'diagnostic' && isStageUnlockedInWorkspace('diagnostic') && (
              <DiagnosticView
                isDark={isDark}
                answers={diagnosticState.answers}
                preferredTieProfile={diagnosticState.preferredTieProfile}
                onSelectOption={handleSelectDiagnosticOption}
                onSelectTieProfile={handleSelectDiagnosticTieProfile}
                onReset={handleResetDiagnostic}
                onApplyProfileToExplorer={handleApplyFromDiagnostic}
                onCreatePlaybookForProfile={(p, note) =>
                  handleCreatePlaybook(p, note)
                }
              />
            )}

            {view === 'playbook' &&
              canAccessPlaybook &&
              (cloudDataLoading ? (
                <div className="rounded-2xl border border-[#E4E6EC] bg-white p-8 text-center text-sm text-[#64748B] dark:border-[#242933] dark:bg-[#15181E] dark:text-[#94A3B8]">
                  Carregando seus roteiros salvos na nuvem...
                </div>
              ) : (
                <PlaybookView
                  brand={brand}
                  playbooks={playbooks}
                  activePlaybookId={activePlaybookId}
                  onSelectPlaybook={setActivePlaybookId}
                  onCreatePlaybook={handleCreatePlaybook}
                  onUpdatePlaybook={handleUpdatePlaybook}
                  onDeletePlaybook={handleDeletePlaybook}
                  onNotify={showFeedback}
                />
              ))}

            {view === 'admin' && isAdmin && (
              <AdminAccessView
                currentAdminEmail={normalizedUserEmail}
                brand={brand}
                onUpdateBrand={setBrand}
                onNotify={showFeedback}
              />
            )}
          </>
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

      {/* Quiet Footer with Brand, Account/Tasting Info, Presentation Link, Sign In/Out & Theme Switch */}
      <footer className="mt-auto border-t border-[#E4E6EC] dark:border-[#20242E]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-4 py-6 text-xs text-[#64748B] dark:text-[#94A3B8] sm:flex-row sm:items-center sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setView(unlockedModules[0] ?? TASTING_MODULE)}
              className="shrink-0 transition-opacity hover:opacity-85"
            >
              <BrandMark brand={brand} size="sm" />
            </button>
            <span aria-hidden="true">·</span>
            {user ? (
              <>
                <span className="font-mono text-[#111318] dark:text-[#E2E8F0]">
                  {normalizedUserEmail}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isAdmin
                    ? 'Administrador'
                    : !isAuthorized
                      ? 'Degustação · aguardando aprovação'
                      : allowedModules.length === ALL_APP_MODULES.length
                        ? 'Acesso completo'
                        : `${allowedModules.length}/4 etapas liberadas`}
                </span>
              </>
            ) : (
              <>
                <span className="font-mono text-[#111318] dark:text-[#E2E8F0]">
                  Modo degustação
                </span>
                <span aria-hidden="true">·</span>
                <span>Diagnóstico aberto (1/4 etapas)</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setViewingLanding(true)}
              className="underline decoration-[#94A3B8]/60 underline-offset-4 transition-colors hover:text-[#111318] dark:hover:text-white"
            >
              Página de apresentação
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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

            {user ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D8DCE4] bg-white px-3 py-1.5 text-xs font-medium text-[#525866] transition-colors hover:bg-[#F1F3F6] hover:text-[#111318] dark:border-[#2E3442] dark:bg-[#15181E] dark:text-[#9CA3AF] dark:hover:bg-[#1E232E] dark:hover:text-white whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            ) : (
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void handleSignIn()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D8DCE4] bg-white px-3 py-1.5 text-xs font-medium text-[#111318] transition-colors hover:bg-[#F1F3F6] disabled:opacity-60 dark:border-[#2E3442] dark:bg-[#15181E] dark:text-[#E2E8F0] dark:hover:bg-[#1E232E] whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5" />
                Entrar
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
