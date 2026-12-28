import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { DISC_ORDER, DISC_PROFILES } from '../data/discSpinData';
import {
  AccessRequestRecord,
  ALL_APP_MODULES,
  AppModuleKey,
  AuthorizationStatus,
  AuthorizedUserRecord,
  DiscKey,
  PlaybookQaEntry,
  SavedPlaybook,
  SpinCode,
  UserRole,
} from '../types';
import { sanitizeDiagnosticAnswers } from '../utils/diagnostic';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrors';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SPIN_CODES: SpinCode[] = ['S', 'P', 'I', 'N'];

export function parseAllowedModules(raw: unknown, role: UserRole): AppModuleKey[] {
  if (role === 'admin' || raw === undefined || raw === null) {
    return [...ALL_APP_MODULES];
  }
  if (!Array.isArray(raw)) {
    return [...ALL_APP_MODULES];
  }
  const set = new Set<AppModuleKey>();
  raw.forEach((item) => {
    if (typeof item === 'string' && ALL_APP_MODULES.includes(item as AppModuleKey)) {
      set.add(item as AppModuleKey);
    }
  });
  const ordered = ALL_APP_MODULES.filter((m) => set.has(m));
  return ordered.length > 0 ? ordered : [...ALL_APP_MODULES];
}

export function normalizeAllowedModulesForWrite(
  modules: AppModuleKey[] | undefined,
  role: UserRole,
): AppModuleKey[] {
  if (role === 'admin') {
    return [...ALL_APP_MODULES];
  }
  if (!Array.isArray(modules) || modules.length === 0) {
    return [...ALL_APP_MODULES];
  }
  const set = new Set<AppModuleKey>();
  modules.forEach((item) => {
    if (ALL_APP_MODULES.includes(item)) {
      set.add(item);
    }
  });
  const ordered = ALL_APP_MODULES.filter((m) => set.has(m));
  return ordered.length > 0 ? ordered : [...ALL_APP_MODULES];
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().slice(0, 128);
}

export function isValidEmailFormat(email: string): boolean {
  const clean = normalizeEmail(email);
  return clean.length >= 5 && clean.length <= 128 && EMAIL_REGEX.test(clean);
}

/**
 * Must stay 100% identical to emailToKey() in firestore.rules:
 * email.lower().replace('[^a-z0-9]', '_')
 */
export function emailToDocKey(email: string): string {
  return normalizeEmail(email).replace(/[^a-z0-9]/g, '_');
}

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function clampPlaybookStages(
  profile: DiscKey,
  stages: SavedPlaybook['stages'],
): SavedPlaybook['stages'] {
  const profileData = DISC_PROFILES[profile];
  const cleanStages = {} as SavedPlaybook['stages'];

  SPIN_CODES.forEach((code) => {
    const raw = stages[code];
    const fallbackQ =
      profileData.etapas.find((e) => e.codigo === code)?.pergunta_exemplo ?? '';
    const selectedQuestions = Array.isArray(raw?.selectedQuestions)
      ? raw.selectedQuestions
          .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
          .slice(0, 20)
          .map((q) => q.slice(0, 500))
      : fallbackQ
        ? [fallbackQ]
        : [];

    const customEntries: PlaybookQaEntry[] = Array.isArray(raw?.customEntries)
      ? raw.customEntries
          .filter((entry) => entry && (entry.question?.trim() || entry.answer?.trim()))
          .slice(0, 30)
          .map((entry, idx) => ({
            id: (entry.id || `qa-${code}-${idx}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `qa-${idx}`,
            question: (entry.question ?? '').slice(0, 500),
            answer: (entry.answer ?? '').slice(0, 1500),
          }))
      : [];

    cleanStages[code] = {
      checked: Boolean(raw?.checked),
      selectedQuestions,
      customQuestion: (raw?.customQuestion ?? '').slice(0, 500),
      customEntries,
      notes: (raw?.notes ?? '').slice(0, 4000),
    };
  });

  return cleanStages;
}

// =========================================================
// Authorization Watchers & Access Requests
// =========================================================

export function subscribeToOwnAuthorization(
  email: string,
  onChange: (record: AuthorizedUserRecord | null) => void,
  onError?: (err: Error) => void,
): () => void {
  const emailKey = emailToDocKey(email);
  const path = `authorized_users/${emailKey}`;
  const ref = doc(db, 'authorized_users', emailKey);

  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onChange(null);
        return;
      }
      const data = snap.data();
      const role: UserRole = data.role === 'admin' ? 'admin' : 'user';
      onChange({
        id: snap.id,
        email: String(data.email ?? ''),
        displayName: String(data.displayName ?? ''),
        role,
        status: data.status === 'active' ? 'active' : 'revoked',
        allowedModules: parseAllowedModules(data.allowedModules, role),
        notes: String(data.notes ?? ''),
        addedBy: String(data.addedBy ?? ''),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function fetchOwnAccessRequest(
  email: string,
): Promise<AccessRequestRecord | null> {
  const emailKey = emailToDocKey(email);
  const path = `access_requests/${emailKey}`;
  try {
    const snap = await getDoc(doc(db, 'access_requests', emailKey));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      id: snap.id,
      uid: String(data.uid ?? ''),
      email: String(data.email ?? ''),
      displayName: String(data.displayName ?? ''),
      message: String(data.message ?? ''),
      status:
        data.status === 'approved' || data.status === 'rejected'
          ? data.status
          : 'pending',
      reviewedBy: String(data.reviewedBy ?? ''),
      createdAt: toIsoString(data.createdAt),
      updatedAt: toIsoString(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitOwnAccessRequest(params: {
  uid: string;
  email: string;
  displayName: string;
  message: string;
  existingStatus?: AccessRequestRecord['status'] | null;
}): Promise<AccessRequestRecord> {
  const cleanEmail = normalizeEmail(params.email);
  const emailKey = emailToDocKey(cleanEmail);
  const path = `access_requests/${emailKey}`;
  const ref = doc(db, 'access_requests', emailKey);
  const cleanName = params.displayName.trim().slice(0, 120);
  const cleanMessage = params.message.trim().slice(0, 300);

  try {
    if (params.existingStatus === 'pending') {
      await updateDoc(ref, {
        displayName: cleanName,
        message: cleanMessage,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: params.uid,
        email: cleanEmail,
        displayName: cleanName,
        message: cleanMessage,
        status: 'pending',
        reviewedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const saved = await fetchOwnAccessRequest(cleanEmail);
    return (
      saved ?? {
        id: emailKey,
        uid: params.uid,
        email: cleanEmail,
        displayName: cleanName,
        message: cleanMessage,
        status: 'pending',
        reviewedBy: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  } catch (error) {
    handleFirestoreError(
      error,
      params.existingStatus === 'pending' ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

// =========================================================
// Admin Management (Authorized Users & Access Requests)
// =========================================================

export async function listAuthorizedUsers(): Promise<AuthorizedUserRecord[]> {
  const path = 'authorized_users';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const data = docSnap.data();
        const role: UserRole = data.role === 'admin' ? 'admin' : 'user';
        return {
          id: docSnap.id,
          email: String(data.email ?? ''),
          displayName: String(data.displayName ?? ''),
          role,
          status: (data.status === 'active' ? 'active' : 'revoked') as AuthorizationStatus,
          allowedModules: parseAllowedModules(data.allowedModules, role),
          notes: String(data.notes ?? ''),
          addedBy: String(data.addedBy ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAuthorizedUser(params: {
  email: string;
  displayName: string;
  role: UserRole;
  allowedModules?: AppModuleKey[];
  notes: string;
  adminEmail: string;
}): Promise<AuthorizedUserRecord> {
  const cleanEmail = normalizeEmail(params.email);
  const emailKey = emailToDocKey(cleanEmail);
  const path = `authorized_users/${emailKey}`;
  const ref = doc(db, 'authorized_users', emailKey);
  const cleanModules = normalizeAllowedModulesForWrite(
    params.allowedModules,
    params.role,
  );

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        displayName: params.displayName.trim().slice(0, 120),
        role: params.role,
        status: 'active',
        allowedModules: cleanModules,
        notes: params.notes.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email: cleanEmail,
        displayName: params.displayName.trim().slice(0, 120),
        role: params.role,
        status: 'active',
        allowedModules: cleanModules,
        notes: params.notes.trim().slice(0, 300),
        addedBy: normalizeEmail(params.adminEmail),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const now = new Date().toISOString();
    return {
      id: emailKey,
      email: cleanEmail,
      displayName: params.displayName.trim().slice(0, 120),
      role: params.role,
      status: 'active',
      allowedModules: cleanModules,
      notes: params.notes.trim().slice(0, 300),
      addedBy: normalizeEmail(params.adminEmail),
      createdAt: existing.exists() ? toIsoString(existing.data().createdAt) : now,
      updatedAt: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateAuthorizedUser(
  emailKey: string,
  patch: {
    displayName?: string;
    role?: UserRole;
    status?: AuthorizationStatus;
    allowedModules?: AppModuleKey[];
    notes?: string;
  },
): Promise<void> {
  const path = `authorized_users/${emailKey}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.displayName !== undefined) {
    payload.displayName = patch.displayName.trim().slice(0, 120);
  }
  if (patch.role !== undefined) {
    payload.role = patch.role;
    if (patch.role === 'admin') {
      payload.allowedModules = [...ALL_APP_MODULES];
    }
  }
  if (patch.status !== undefined) {
    payload.status = patch.status;
  }
  if (patch.allowedModules !== undefined && patch.role !== 'admin') {
    payload.allowedModules = normalizeAllowedModulesForWrite(
      patch.allowedModules,
      patch.role ?? 'user',
    );
  }
  if (patch.notes !== undefined) {
    payload.notes = patch.notes.trim().slice(0, 300);
  }

  try {
    await updateDoc(doc(db, 'authorized_users', emailKey), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAuthorizedUser(emailKey: string): Promise<void> {
  const path = `authorized_users/${emailKey}`;
  try {
    await deleteDoc(doc(db, 'authorized_users', emailKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listAccessRequests(): Promise<AccessRequestRecord[]> {
  const path = 'access_requests';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          uid: String(data.uid ?? ''),
          email: String(data.email ?? ''),
          displayName: String(data.displayName ?? ''),
          message: String(data.message ?? ''),
          status: (
            data.status === 'approved' || data.status === 'rejected'
              ? data.status
              : 'pending'
          ) as AccessRequestRecord['status'],
          reviewedBy: String(data.reviewedBy ?? ''),
          createdAt: toIsoString(data.createdAt),
          updatedAt: toIsoString(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function approveAccessRequestAtomic(params: {
  request: AccessRequestRecord;
  role: UserRole;
  allowedModules?: AppModuleKey[];
  adminEmail: string;
}): Promise<void> {
  const cleanEmail = normalizeEmail(params.request.email);
  const emailKey = emailToDocKey(cleanEmail);
  const authRef = doc(db, 'authorized_users', emailKey);
  const reqRef = doc(db, 'access_requests', params.request.id);
  const cleanAdmin = normalizeEmail(params.adminEmail);
  const cleanModules = normalizeAllowedModulesForWrite(
    params.allowedModules,
    params.role,
  );

  try {
    const existingAuth = await getDoc(authRef);
    const batch = writeBatch(db);

    if (existingAuth.exists()) {
      batch.update(authRef, {
        displayName: params.request.displayName.trim().slice(0, 120),
        role: params.role,
        status: 'active',
        allowedModules: cleanModules,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(authRef, {
        email: cleanEmail,
        displayName: params.request.displayName.trim().slice(0, 120),
        role: params.role,
        status: 'active',
        allowedModules: cleanModules,
        notes: params.request.message
          ? `Aprovado via solicitação: ${params.request.message}`.slice(0, 300)
          : 'Aprovado via solicitação de acesso',
        addedBy: cleanAdmin,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(reqRef, {
      status: 'approved',
      reviewedBy: cleanAdmin,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `access_requests/${params.request.id}`);
  }
}

export async function rejectAccessRequest(
  requestId: string,
  adminEmail: string,
): Promise<void> {
  const path = `access_requests/${requestId}`;
  try {
    await updateDoc(doc(db, 'access_requests', requestId), {
      status: 'rejected',
      reviewedBy: normalizeEmail(adminEmail),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAccessRequest(requestId: string): Promise<void> {
  const path = `access_requests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'access_requests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// User Playbooks (Cloud Sync)
// =========================================================

export async function listUserPlaybooks(uid: string): Promise<SavedPlaybook[]> {
  const path = `users/${uid}/playbooks`;
  try {
    const q = query(
      collection(db, 'users', uid, 'playbooks'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const data = docSnap.data();
        const profile: DiscKey = DISC_ORDER.includes(data.profile as DiscKey)
          ? (data.profile as DiscKey)
          : 'D';
        const stages = clampPlaybookStages(
          profile,
          (data.stages ?? {}) as SavedPlaybook['stages'],
        );
        return {
          id: docSnap.id,
          clientName: String(data.clientName ?? ''),
          company: String(data.company ?? ''),
          profile,
          updatedAt: toIsoString(data.updatedAt),
          stages,
        };
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createUserPlaybook(
  uid: string,
  playbook: SavedPlaybook,
): Promise<void> {
  const safeId = playbook.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `users/${uid}/playbooks/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'playbooks', safeId), {
      ownerId: uid,
      clientName: playbook.clientName.slice(0, 160),
      company: playbook.company.slice(0, 160),
      profile: playbook.profile,
      stages: clampPlaybookStages(playbook.profile, playbook.stages),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserPlaybook(
  uid: string,
  playbook: SavedPlaybook,
): Promise<void> {
  const safeId = playbook.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `users/${uid}/playbooks/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'playbooks', safeId), {
      clientName: playbook.clientName.slice(0, 160),
      company: playbook.company.slice(0, 160),
      profile: playbook.profile,
      stages: clampPlaybookStages(playbook.profile, playbook.stages),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserPlaybook(
  uid: string,
  playbookId: string,
): Promise<void> {
  const safeId = playbookId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `users/${uid}/playbooks/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'playbooks', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// =========================================================
// User Diagnostic State (Cloud Sync)
// =========================================================

export async function fetchUserDiagnostic(uid: string): Promise<{
  answers: Record<string, string>;
  preferredTieProfile: DiscKey | null;
} | null> {
  const path = `users/${uid}/diagnostics/current`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'diagnostics', 'current'));
    if (!snap.exists()) return null;
    const data = snap.data();
    const answers = sanitizeDiagnosticAnswers(data.answers);
    const pref =
      typeof data.preferredTieProfile === 'string' &&
      DISC_ORDER.includes(data.preferredTieProfile as DiscKey)
        ? (data.preferredTieProfile as DiscKey)
        : null;
    return { answers, preferredTieProfile: pref };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserDiagnostic(
  uid: string,
  state: {
    answers: Record<string, string>;
    preferredTieProfile: DiscKey | null;
  },
): Promise<void> {
  const path = `users/${uid}/diagnostics/current`;
  const cleanAnswers = sanitizeDiagnosticAnswers(state.answers);
  try {
    await setDoc(doc(db, 'users', uid, 'diagnostics', 'current'), {
      ownerId: uid,
      answers: cleanAnswers,
      preferredTieProfile: state.preferredTieProfile ?? '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
