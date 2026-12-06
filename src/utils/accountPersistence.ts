import type { UserAccount } from '../types';
import { emailToDocId } from './firestoreSync';

export const MASTER_CREATOR_EMAIL = 'milagrosmarques6@gmail.com';
export const LEGACY_PLACEHOLDER_CREATOR_EMAILS = new Set([
  'noctabooks160@gmail.com',
  'evelincazanda@gmail.com',
]);

export const USERS_DIRECTORY_STORAGE_KEY = 'noctabooks_users_directory_v1';
export const USERS_DIRECTORY_OFFLINE_KEY = 'users_directory_v1';

export const SESSION_EMAIL_KEY = 'noctabooks_session_email_v3';
export const LEGACY_SESSION_EMAIL_KEYS = [
  'noctabooks_session_email_v3',
  'noctabooks_session_email_v2',
  'noctabooks_session_email_v1',
  'noctabooks_session_email',
  'session_email',
];

export const CACHED_USER_KEY = 'noctabooks_cached_session_user_v1';
export const LEGACY_USERS_DIRECTORY_KEYS = [
  USERS_DIRECTORY_STORAGE_KEY,
  'noctabooks_users_directory',
  'noctabooks_users_v2',
  'noctabooks_users_v1',
  'noctabooks_users',
  'noctabooks_accounts_v2',
  'noctabooks_accounts_v1',
  'noctabooks_accounts',
  'noctabooks_registered_users',
  'noctabooks_user_directory',
  'usersDirectory',
];

export const LEGACY_SINGLE_USER_KEYS = [
  CACHED_USER_KEY,
  'noctabooks_cached_session_user',
  'noctabooks_user_v1',
  'noctabooks_user',
  'noctabooks_current_user',
  'noctabooks_auth_user',
];

const WRITING_DRAFT_PREFIX = 'noctabooks_live_writing_project_v1_';

export function normalizeEmail(raw?: string | null): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function isMasterCreatorEmail(
  email?: string | null,
  configuredCreatorEmail?: string | null,
): boolean {
  const clean = normalizeEmail(email);
  if (!clean) return false;
  if (clean === MASTER_CREATOR_EMAIL) return true;
  const cleanConfigured = normalizeEmail(configuredCreatorEmail);
  if (
    cleanConfigured &&
    !LEGACY_PLACEHOLDER_CREATOR_EMAILS.has(cleanConfigured) &&
    clean === cleanConfigured
  ) {
    return true;
  }
  return false;
}

export function buildMasterCreatorAccount(
  existing?: Partial<UserAccount> | null,
): UserAccount {
  const cleanId =
    existing?.id && existing.id !== 'usr_guest'
      ? existing.id
      : 'usr_creator_milagros';
  return {
    id: cleanId,
    name: existing?.name?.trim() || 'Milagros Marqués',
    legalFirstName: existing?.legalFirstName?.trim() || 'Milagros',
    legalLastName: existing?.legalLastName?.trim() || 'Marqués',
    email: MASTER_CREATOR_EMAIL,
    gmailVerified: true,
    dob: existing?.dob || '1995-01-01',
    passwordHash: existing?.passwordHash,
    securityQuestion: existing?.securityQuestion,
    securityAnswerHash: existing?.securityAnswerHash,
    recoveryCodeHash: existing?.recoveryCodeHash,
    acceptedLaws: true,
    acceptedCopyrightDeclaration: true,
    isFounder: true,
    isCreator: true,
    hasPlus: true,
    hasAdminDelegation: true,
    suspended: false,
    bio:
      existing?.bio?.trim() ||
      'Creadora y Administradora principal de Noctabooks. Curadora del catálogo nocturno y responsable de la comunidad literaria.',
    role: 'Creador/a de Noctabooks',
    createdAt: existing?.createdAt || '2026-01-01T10:00:00.000Z',
    themePreference: existing?.themePreference || 'obsidiana',
    notificationPreferences: {
      newChapters: true,
      commentsOnOwnWorks: true,
      systemAlerts: true,
      ...(existing?.notificationPreferences ?? {}),
    },
    referralCode: existing?.referralCode || 'NOCTA-MILAGROS',
    referredByCode: existing?.referredByCode,
    referredEmails: Array.isArray(existing?.referredEmails)
      ? existing.referredEmails.map((em) => normalizeEmail(em)).filter(Boolean)
      : [],
  };
}

function buildQuickReferralCode(name: string): string {
  const prefix =
    name
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 4) || 'NOCT';
  const rand = Math.floor(100 + Math.random() * 900);
  return `NOCTA-${prefix}${rand}`;
}

export function normalizeUserAccountRecord(
  raw: unknown,
  configuredCreatorEmail?: string | null,
): UserAccount | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<UserAccount> & Record<string, unknown>;
  const rawEmail =
    typeof candidate.email === 'string'
      ? candidate.email
      : typeof candidate.userEmail === 'string'
        ? candidate.userEmail
        : '';
  const cleanEmail = normalizeEmail(rawEmail);
  if (!cleanEmail || !cleanEmail.includes('@')) return null;

  const isMaster = isMasterCreatorEmail(cleanEmail, configuredCreatorEmail);
  if (isMaster && cleanEmail === MASTER_CREATOR_EMAIL) {
    return buildMasterCreatorAccount({
      ...candidate,
      email: cleanEmail,
    });
  }

  const fallbackName =
    (typeof candidate.name === 'string' && candidate.name.trim()) ||
    (typeof candidate.displayName === 'string' && candidate.displayName.trim()) ||
    cleanEmail.split('@')[0] ||
    'Lector/a Nocturno/a';

  const cleanRole = isMaster
    ? 'Creador/a de Noctabooks'
    : candidate.role === 'Creador/a de Noctabooks'
      ? 'Lector/a y Escritor/a'
      : typeof candidate.role === 'string' && candidate.role.trim()
        ? candidate.role
        : 'Lector/a y Escritor/a';

  return {
    id:
      typeof candidate.id === 'string' && candidate.id && candidate.id !== 'usr_guest'
        ? candidate.id
        : `usr_${emailToDocId(cleanEmail)}`,
    name: fallbackName,
    legalFirstName:
      typeof candidate.legalFirstName === 'string'
        ? candidate.legalFirstName.trim()
        : undefined,
    legalLastName:
      typeof candidate.legalLastName === 'string'
        ? candidate.legalLastName.trim()
        : undefined,
    email: cleanEmail,
    gmailVerified: Boolean(candidate.gmailVerified ?? true),
    dob: typeof candidate.dob === 'string' ? candidate.dob : '',
    passwordHash:
      typeof candidate.passwordHash === 'string' && candidate.passwordHash
        ? candidate.passwordHash
        : undefined,
    securityQuestion:
      typeof candidate.securityQuestion === 'string'
        ? candidate.securityQuestion
        : undefined,
    securityAnswerHash:
      typeof candidate.securityAnswerHash === 'string'
        ? candidate.securityAnswerHash
        : undefined,
    recoveryCodeHash:
      typeof candidate.recoveryCodeHash === 'string'
        ? candidate.recoveryCodeHash
        : undefined,
    acceptedLaws: Boolean(candidate.acceptedLaws ?? true),
    acceptedCopyrightDeclaration: Boolean(
      candidate.acceptedCopyrightDeclaration ?? true,
    ),
    isFounder: isMaster || Boolean(candidate.isFounder),
    isCreator: isMaster,
    hasPlus: isMaster || Boolean(candidate.hasPlus),
    hasAdminDelegation: isMaster || Boolean(candidate.hasAdminDelegation),
    suspended: isMaster ? false : Boolean(candidate.suspended),
    bio:
      typeof candidate.bio === 'string' && candidate.bio.trim()
        ? candidate.bio
        : 'Lector/a nocturno/a y escritor/a en Noctabooks.',
    role: cleanRole,
    createdAt:
      typeof candidate.createdAt === 'string' && candidate.createdAt
        ? candidate.createdAt
        : new Date().toISOString(),
    themePreference:
      candidate.themePreference === 'original' ||
      candidate.themePreference === 'crema' ||
      candidate.themePreference === 'borgona_suave' ||
      candidate.themePreference === 'claro' ||
      candidate.themePreference === 'obsidiana' ||
      candidate.themePreference === 'burdeos' ||
      candidate.themePreference === 'pergamino'
        ? candidate.themePreference
        : 'obsidiana',
    notificationPreferences: {
      newChapters: true,
      commentsOnOwnWorks: true,
      systemAlerts: true,
      ...(candidate.notificationPreferences &&
      typeof candidate.notificationPreferences === 'object'
        ? candidate.notificationPreferences
        : {}),
    },
    referralCode:
      typeof candidate.referralCode === 'string' && candidate.referralCode.trim()
        ? candidate.referralCode.trim().toUpperCase()
        : buildQuickReferralCode(fallbackName),
    referredByCode:
      typeof candidate.referredByCode === 'string' && candidate.referredByCode.trim()
        ? candidate.referredByCode.trim().toUpperCase()
        : undefined,
    referredEmails: Array.isArray(candidate.referredEmails)
      ? Array.from(
          new Set(
            candidate.referredEmails
              .map((em) => normalizeEmail(String(em)))
              .filter(Boolean),
          ),
        )
      : [],
  };
}

export function mergeUserAccountRecords(
  base: UserAccount,
  incoming: UserAccount,
  configuredCreatorEmail?: string | null,
): UserAccount {
  const cleanEmail = normalizeEmail(incoming.email || base.email);
  const isMaster = isMasterCreatorEmail(cleanEmail, configuredCreatorEmail);
  const mergedRefs = Array.from(
    new Set(
      [...(base.referredEmails ?? []), ...(incoming.referredEmails ?? [])]
        .map((em) => normalizeEmail(em))
        .filter(Boolean),
    ),
  );

  const merged: UserAccount = {
    ...base,
    ...incoming,
    id:
      incoming.id && incoming.id !== 'usr_guest'
        ? incoming.id
        : base.id && base.id !== 'usr_guest'
          ? base.id
          : `usr_${emailToDocId(cleanEmail)}`,
    email: cleanEmail,
    name: incoming.name?.trim() || base.name,
    legalFirstName: incoming.legalFirstName?.trim() || base.legalFirstName,
    legalLastName: incoming.legalLastName?.trim() || base.legalLastName,
    dob: incoming.dob || base.dob,
    passwordHash: incoming.passwordHash || base.passwordHash,
    securityQuestion: incoming.securityQuestion || base.securityQuestion,
    securityAnswerHash: incoming.securityAnswerHash || base.securityAnswerHash,
    recoveryCodeHash: incoming.recoveryCodeHash || base.recoveryCodeHash,
    gmailVerified: Boolean(incoming.gmailVerified || base.gmailVerified),
    acceptedLaws: Boolean(incoming.acceptedLaws || base.acceptedLaws),
    acceptedCopyrightDeclaration: Boolean(
      incoming.acceptedCopyrightDeclaration || base.acceptedCopyrightDeclaration,
    ),
    isCreator: isMaster,
    isFounder: isMaster || Boolean(incoming.isFounder || base.isFounder),
    hasPlus: isMaster || Boolean(incoming.hasPlus || base.hasPlus),
    hasAdminDelegation:
      isMaster || Boolean(incoming.hasAdminDelegation || base.hasAdminDelegation),
    suspended: isMaster ? false : Boolean(incoming.suspended ?? base.suspended),
    role: isMaster
      ? 'Creador/a de Noctabooks'
      : incoming.role === 'Creador/a de Noctabooks'
        ? base.role && base.role !== 'Creador/a de Noctabooks'
          ? base.role
          : 'Lector/a y Escritor/a'
        : incoming.role || base.role || 'Lector/a y Escritor/a',
    referralCode: incoming.referralCode || base.referralCode,
    referredByCode: incoming.referredByCode || base.referredByCode,
    referredEmails: mergedRefs,
    notificationPreferences: {
      newChapters: true,
      commentsOnOwnWorks: true,
      systemAlerts: true,
      ...(base.notificationPreferences ?? {}),
      ...(incoming.notificationPreferences ?? {}),
    },
  };

  if (cleanEmail === MASTER_CREATOR_EMAIL) {
    return buildMasterCreatorAccount(merged);
  }
  return merged;
}

export function mergeUsersDirectoryLists(
  primaryList: UserAccount[],
  secondaryList: UserAccount[],
  configuredCreatorEmail?: string | null,
): UserAccount[] {
  const byEmail = new Map<string, UserAccount>();

  const ingest = (list: UserAccount[]) => {
    for (const item of list) {
      const normalized = normalizeUserAccountRecord(item, configuredCreatorEmail);
      if (!normalized) continue;
      const existing = byEmail.get(normalized.email);
      if (existing) {
        byEmail.set(
          normalized.email,
          mergeUserAccountRecords(existing, normalized, configuredCreatorEmail),
        );
      } else {
        byEmail.set(normalized.email, normalized);
      }
    }
  };

  ingest(primaryList);
  ingest(secondaryList);

  // Always guarantee the protected Master Creator account exists in the directory
  const existingMaster = byEmail.get(MASTER_CREATOR_EMAIL);
  const protectedMaster = buildMasterCreatorAccount(existingMaster);
  byEmail.set(MASTER_CREATOR_EMAIL, protectedMaster);

  const all = Array.from(byEmail.values());
  // Keep Master Creator first, then preserve order
  return [
    protectedMaster,
    ...all.filter((u) => u.email !== MASTER_CREATOR_EMAIL),
  ];
}

export function saveUsersDirectoryToStorage(list: UserAccount[]): void {
  if (typeof window === 'undefined') return;
  try {
    const protectedList = mergeUsersDirectoryLists(list, []);
    window.localStorage.setItem(
      USERS_DIRECTORY_STORAGE_KEY,
      JSON.stringify(protectedList),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function migrateAndLoadUsersDirectory(
  seedUsers: UserAccount[] = [],
  configuredCreatorEmail?: string | null,
): UserAccount[] {
  const recovered: UserAccount[] = [];

  if (typeof window !== 'undefined') {
    const tryParseAndCollect = (raw: string | null) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          for (const entry of parsed) {
            const norm = normalizeUserAccountRecord(entry, configuredCreatorEmail);
            if (norm) recovered.push(norm);
          }
        } else {
          const norm = normalizeUserAccountRecord(parsed, configuredCreatorEmail);
          if (norm) recovered.push(norm);
        }
      } catch {
        // Ignore non-JSON or malformed keys
      }
    };

    try {
      for (const key of LEGACY_USERS_DIRECTORY_KEYS) {
        tryParseAndCollect(window.localStorage.getItem(key));
      }
      for (const key of LEGACY_SINGLE_USER_KEYS) {
        tryParseAndCollect(window.localStorage.getItem(key));
      }

      // Scan all localStorage keys for any older user/account objects or per-email writing drafts
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (!key) continue;
        const lowerKey = key.toLowerCase();

        if (key.startsWith(WRITING_DRAFT_PREFIX)) {
          const suffixEmail = normalizeEmail(key.slice(WRITING_DRAFT_PREFIX.length));
          if (suffixEmail && suffixEmail.includes('@') && suffixEmail !== 'guest') {
            let authorName = '';
            try {
              const draftParsed = JSON.parse(window.localStorage.getItem(key) || '{}') as {
                project?: { authorName?: string };
                authorName?: string;
              };
              authorName =
                draftParsed?.project?.authorName?.trim() ||
                draftParsed?.authorName?.trim() ||
                '';
            } catch {
              // ignore
            }
            const stub = normalizeUserAccountRecord(
              {
                id: `usr_${emailToDocId(suffixEmail)}`,
                email: suffixEmail,
                name: authorName || suffixEmail.split('@')[0],
                gmailVerified: true,
                acceptedLaws: true,
                acceptedCopyrightDeclaration: true,
              },
              configuredCreatorEmail,
            );
            if (stub) recovered.push(stub);
          }
          continue;
        }

        if (
          lowerKey.includes('user') ||
          lowerKey.includes('account') ||
          lowerKey.includes('usuario') ||
          lowerKey.includes('cuenta')
        ) {
          tryParseAndCollect(window.localStorage.getItem(key));
        }
      }
    } catch {
      // Ignore localStorage access failures
    }
  }

  const merged = mergeUsersDirectoryLists(
    seedUsers,
    recovered,
    configuredCreatorEmail,
  );
  saveUsersDirectoryToStorage(merged);
  return merged;
}

export function readAndMigrateSessionEmail(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    for (const key of LEGACY_SESSION_EMAIL_KEYS) {
      const val = normalizeEmail(window.localStorage.getItem(key));
      if (val && val.includes('@')) {
        if (key !== SESSION_EMAIL_KEY) {
          window.localStorage.setItem(SESSION_EMAIL_KEY, val);
        }
        return val;
      }
    }
    for (const key of LEGACY_SINGLE_USER_KEYS) {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as { email?: string };
        const clean = normalizeEmail(parsed?.email);
        if (clean && clean.includes('@')) {
          window.localStorage.setItem(SESSION_EMAIL_KEY, clean);
          return clean;
        }
      } catch {
        // ignore
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function upsertUserInStorage(
  account: UserAccount,
  configuredCreatorEmail?: string | null,
): UserAccount[] {
  const existing = migrateAndLoadUsersDirectory([], configuredCreatorEmail);
  const next = mergeUsersDirectoryLists(
    existing,
    [account],
    configuredCreatorEmail,
  );
  saveUsersDirectoryToStorage(next);
  return next;
}
