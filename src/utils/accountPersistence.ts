import type { UserAccount } from '../types';

export function emailToDocId(email: string): string {
  const clean = email.trim().toLowerCase();
  if (!clean) return 'guest';
  let hex = '';
  for (let i = 0; i < clean.length; i++) {
    hex += clean.charCodeAt(i).toString(16).padStart(2, '0');
  }
  return `u_${hex.slice(0, 120)}`;
}

export function isLikelyEmail(raw?: string | null): boolean {
  if (typeof raw !== 'string') return false;
  const clean = raw.trim().toLowerCase();
  if (!clean || clean.length < 5 || clean.length > 320 || /\s/.test(clean)) return false;
  return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(clean);
}

export function docIdToEmail(docId?: string | null): string | null {
  if (typeof docId !== 'string' || !docId.startsWith('u_')) return null;
  const hex = docId.slice(2);
  if (hex.length < 10 || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  let decoded = '';
  for (let i = 0; i < hex.length; i += 2) {
    const code = parseInt(hex.slice(i, i + 2), 16);
    if (code < 33 || code > 126) return null;
    decoded += String.fromCharCode(code);
  }
  const clean = decoded.trim().toLowerCase();
  return isLikelyEmail(clean) ? clean : null;
}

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

export function canonicalizeGmailKey(raw?: string | null): string {
  const clean = normalizeEmail(raw);
  if (!clean || !clean.includes('@')) return clean;
  const [localPart, domainPart] = clean.split('@');
  if (domainPart === 'gmail.com' || domainPart === 'googlemail.com') {
    const withoutPlus = localPart.split('+')[0];
    return `${withoutPlus.replace(/\./g, '')}@gmail.com`;
  }
  return clean;
}

export function areEmailsEquivalent(a?: string | null, b?: string | null): boolean {
  const cleanA = normalizeEmail(a);
  const cleanB = normalizeEmail(b);
  if (!cleanA || !cleanB) return false;
  if (cleanA === cleanB) return true;
  return canonicalizeGmailKey(cleanA) === canonicalizeGmailKey(cleanB);
}

export function isMasterCreatorEmail(
  email?: string | null,
  configuredCreatorEmail?: string | null,
): boolean {
  const clean = normalizeEmail(email);
  if (!clean) return false;
  if (areEmailsEquivalent(clean, MASTER_CREATOR_EMAIL)) return true;
  const cleanConfigured = normalizeEmail(configuredCreatorEmail);
  if (
    cleanConfigured &&
    !LEGACY_PLACEHOLDER_CREATOR_EMAILS.has(cleanConfigured) &&
    areEmailsEquivalent(clean, cleanConfigured)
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
      : typeof candidate.gmail === 'string'
        ? candidate.gmail
        : typeof candidate.correo === 'string'
          ? candidate.correo
          : typeof candidate.mail === 'string'
            ? candidate.mail
            : typeof candidate.emailAddress === 'string'
              ? candidate.emailAddress
              : typeof candidate.userEmail === 'string'
                ? candidate.userEmail
                : typeof candidate.authorEmail === 'string'
                  ? candidate.authorEmail
                  : '';
  const cleanEmail = normalizeEmail(rawEmail);
  if (!isLikelyEmail(cleanEmail)) return null;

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
    (typeof candidate.nombre === 'string' && candidate.nombre.trim()) ||
    (typeof candidate.apodo === 'string' && candidate.apodo.trim()) ||
    (typeof candidate.authorName === 'string' && candidate.authorName.trim()) ||
    (typeof candidate.username === 'string' && candidate.username.trim()) ||
    (typeof candidate.fullName === 'string' && candidate.fullName.trim()) ||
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

const WRITE_UI_PREFIX = 'noctabooks_write_ui_v1_';
const FOLLOWING_PREFIX = 'siguiendo_';
const NOVELS_CACHE_STORAGE_KEY = 'noctabooks_novels_cache_v1';
const SCHEDULES_CACHE_STORAGE_KEY = 'noctabooks_schedules_cache_v1';
const OPEN_READER_STORAGE_KEY = 'noctabooks_open_reader_v1';
const SUSPENDED_EMAILS_STORAGE_KEY = 'noctabooks_suspended_emails';

const FIRESTORE_ALLOWED_USER_KEYS = new Set<string>([
  'id',
  'name',
  'email',
  'dob',
  'acceptedLaws',
  'isFounder',
  'isCreator',
  'hasAdminDelegation',
  'hasPlus',
  'suspended',
  'acceptedCopyrightDeclaration',
  'bio',
  'role',
  'createdAt',
  'themePreference',
  'notificationPreferences',
  'readingGoal',
  'plusWaitlistJoined',
  'referralCode',
  'referredByCode',
  'referredEmails',
  'passwordHash',
  'legalFirstName',
  'legalLastName',
  'gmailVerified',
  'securityQuestion',
  'securityAnswerHash',
  'recoveryCodeHash',
]);

const FIRESTORE_STRING_MAX_LENGTHS: Record<string, number> = {
  dob: 32,
  bio: 2000,
  role: 120,
  createdAt: 64,
  themePreference: 40,
  referralCode: 64,
  referredByCode: 64,
  passwordHash: 256,
  legalFirstName: 120,
  legalLastName: 120,
  securityQuestion: 256,
  securityAnswerHash: 256,
  recoveryCodeHash: 256,
};

const FIRESTORE_BOOLEAN_KEYS = new Set<string>([
  'acceptedLaws',
  'isFounder',
  'isCreator',
  'hasAdminDelegation',
  'hasPlus',
  'suspended',
  'acceptedCopyrightDeclaration',
  'plusWaitlistJoined',
  'gmailVerified',
]);

function stripUndefinedDeep(obj: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'object' && !Array.isArray(v)) {
      clean[k] = stripUndefinedDeep(v as Record<string, unknown>);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

export function sanitizeUserForFirestore(
  account: UserAccount,
): Record<string, unknown> {
  const cleanEmail = normalizeEmail(account.email).slice(0, 320);
  const safeId =
    typeof account.id === 'string' && /^[a-zA-Z0-9_-]{1,256}$/.test(account.id)
      ? account.id
      : `usr_${emailToDocId(cleanEmail || 'guest')}`.slice(0, 256);
  const safeName =
    (typeof account.name === 'string' && account.name.trim()) ||
    cleanEmail.split('@')[0] ||
    'Lector/a Nocturno/a';

  const sanitized: Record<string, unknown> = {
    id: safeId,
    name: safeName.slice(0, 120),
    email: cleanEmail,
  };

  for (const key of Object.keys(account) as Array<keyof UserAccount>) {
    if (key === 'id' || key === 'name' || key === 'email') continue;
    if (!FIRESTORE_ALLOWED_USER_KEYS.has(key)) continue;
    const val = account[key];
    if (val === undefined || val === null) continue;

    if (key in FIRESTORE_STRING_MAX_LENGTHS) {
      if (typeof val === 'string') {
        sanitized[key] = val.slice(0, FIRESTORE_STRING_MAX_LENGTHS[key]);
      }
      continue;
    }

    if (FIRESTORE_BOOLEAN_KEYS.has(key)) {
      if (typeof val === 'boolean') {
        sanitized[key] = val;
      }
      continue;
    }

    if (key === 'referredEmails') {
      if (Array.isArray(val)) {
        sanitized[key] = val
          .filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
          .map((item) => item.trim().toLowerCase().slice(0, 320))
          .slice(0, 500);
      }
      continue;
    }

    if (key === 'notificationPreferences' || key === 'readingGoal') {
      if (typeof val === 'object' && !Array.isArray(val)) {
        sanitized[key] = stripUndefinedDeep(val as unknown as Record<string, unknown>);
      }
    }
  }

  return sanitized;
}

export function findUserByEmailInList(
  list: UserAccount[],
  rawEmail?: string | null,
): UserAccount | null {
  const clean = normalizeEmail(rawEmail);
  if (!clean) return null;
  const exact = list.find((u) => normalizeEmail(u.email) === clean);
  if (exact) return exact;
  return list.find((u) => areEmailsEquivalent(u.email, clean)) ?? null;
}

const NON_ACCOUNT_PLACEHOLDER_EMAILS = new Set([
  'anonima@noctabooks.app',
  'noctabooks@noctabooks.app',
  'tunombre@gmail.com',
  'ejemplo@gmail.com',
  'example@gmail.com',
  'guest',
]);

const SKIP_RECURSION_KEYS = new Set([
  'paragraphs',
  'content',
  'chapterContent',
  'synopsis',
  'bio',
  'lawsText',
  'text',
  'body',
  'comment',
  'quoteSnippet',
  'description',
  'reason',
  'message',
  'creatorReply',
  'coverUrl',
  'portraitUrl',
  'profilePortraitUrl',
  'dailyMinutes',
  'monthlyMinutes',
  'readingProgress',
]);

const EXPLICIT_EMAIL_FIELDS = [
  'email',
  'gmail',
  'correo',
  'mail',
  'emailAddress',
  'userEmail',
  'authorEmail',
  'coAuthorEmail',
  'commentAuthorEmail',
  'hostEmail',
  'senderEmail',
  'redeemedByEmail',
  'reporterEmail',
  'replyToEmail',
  'targetEmail',
  'actorEmail',
];

function extractEmailsFromString(raw: string): string[] {
  const matches = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g);
  if (!matches) return [];
  return matches
    .map((m) => normalizeEmail(m))
    .filter(
      (em) =>
        isLikelyEmail(em) &&
        !NON_ACCOUNT_PLACEHOLDER_EMAILS.has(em),
    );
}

function buildRecoveredStub(
  params: {
    email?: string | null;
    name?: string | null;
    id?: string | null;
    isFounder?: boolean;
    suspended?: boolean;
  },
  configuredCreatorEmail?: string | null,
): UserAccount | null {
  const cleanEmail = normalizeEmail(params.email);
  if (
    !isLikelyEmail(cleanEmail) ||
    NON_ACCOUNT_PLACEHOLDER_EMAILS.has(cleanEmail)
  ) {
    return null;
  }
  const safeId =
    typeof params.id === 'string' &&
    /^[a-zA-Z0-9_-]{1,256}$/.test(params.id) &&
    params.id !== 'usr_guest'
      ? params.id
      : `usr_${emailToDocId(cleanEmail)}`;

  return normalizeUserAccountRecord(
    {
      id: safeId,
      email: cleanEmail,
      name: params.name?.trim() || cleanEmail.split('@')[0] || 'Lector/a Nocturno/a',
      gmailVerified: true,
      acceptedLaws: true,
      acceptedCopyrightDeclaration: true,
      isFounder: Boolean(params.isFounder),
      suspended: Boolean(params.suspended),
    },
    configuredCreatorEmail,
  );
}

export function extractAccountsFromUnknown(
  rawValue: unknown,
  configuredCreatorEmail?: string | null,
  depth = 0,
  visited: WeakSet<object> = new WeakSet(),
): UserAccount[] {
  if (!rawValue || typeof rawValue !== 'object' || depth > 16) return [];
  if (visited.has(rawValue)) return [];
  visited.add(rawValue);

  const results: UserAccount[] = [];

  if (Array.isArray(rawValue)) {
    for (const item of rawValue) {
      if (typeof item === 'string') {
        const found = extractEmailsFromString(item);
        for (const em of found) {
          const stub = buildRecoveredStub({ email: em }, configuredCreatorEmail);
          if (stub) results.push(stub);
        }
      } else {
        results.push(
          ...extractAccountsFromUnknown(item, configuredCreatorEmail, depth + 1, visited),
        );
      }
    }
    return results;
  }

  const obj = rawValue as Record<string, unknown>;

  // 1. Direct UserAccount / profile object (supports email, gmail, correo, mail, emailAddress, userEmail)
  for (const field of ['email', 'gmail', 'correo', 'mail', 'emailAddress'] as const) {
    const val = obj[field];
    if (typeof val === 'string' && isLikelyEmail(val)) {
      const clean = normalizeEmail(val);
      if (!NON_ACCOUNT_PLACEHOLDER_EMAILS.has(clean)) {
        const norm = normalizeUserAccountRecord({ ...obj, email: clean }, configuredCreatorEmail);
        if (norm) results.push(norm);
      }
    }
  }

  // 2. Specialized domain fields (novels, schedules, liveRooms, helpMessages, founderCodes, comments, readingStates, reports)
  if (typeof obj.authorEmail === 'string' && isLikelyEmail(obj.authorEmail)) {
    const stub = buildRecoveredStub(
      {
        email: obj.authorEmail,
        name: typeof obj.authorName === 'string' ? obj.authorName : undefined,
        id: typeof obj.authorId === 'string' ? obj.authorId : undefined,
        isFounder: Boolean(obj.authorIsFounder),
      },
      configuredCreatorEmail,
    );
    if (stub) results.push(stub);
  }
  if (typeof obj.coAuthorEmail === 'string' && isLikelyEmail(obj.coAuthorEmail)) {
    const stub = buildRecoveredStub(
      {
        email: obj.coAuthorEmail,
        name: typeof obj.coAuthorName === 'string' ? obj.coAuthorName : undefined,
      },
      configuredCreatorEmail,
    );
    if (stub) results.push(stub);
  }
  if (typeof obj.hostEmail === 'string' && isLikelyEmail(obj.hostEmail)) {
    const stub = buildRecoveredStub(
      {
        email: obj.hostEmail,
        name: typeof obj.hostName === 'string' ? obj.hostName : undefined,
        isFounder: Boolean(obj.hostIsFounder),
      },
      configuredCreatorEmail,
    );
    if (stub) results.push(stub);
  }
  if (typeof obj.senderEmail === 'string' && isLikelyEmail(obj.senderEmail)) {
    const stub = buildRecoveredStub(
      {
        email: obj.senderEmail,
        name: typeof obj.senderName === 'string' ? obj.senderName : undefined,
      },
      configuredCreatorEmail,
    );
    if (stub) results.push(stub);
  }
  if (typeof obj.redeemedByEmail === 'string' && isLikelyEmail(obj.redeemedByEmail)) {
    const stub = buildRecoveredStub(
      {
        email: obj.redeemedByEmail,
        name: typeof obj.redeemedByName === 'string' ? obj.redeemedByName : undefined,
        isFounder: true,
      },
      configuredCreatorEmail,
    );
    if (stub) results.push(stub);
  }

  // 3. Any remaining explicit email properties (commentAuthorEmail, userEmail, reporterEmail, replyToEmail, etc.)
  for (const field of EXPLICIT_EMAIL_FIELDS) {
    const val = obj[field];
    if (typeof val === 'string' && isLikelyEmail(val)) {
      const stub = buildRecoveredStub(
        {
          email: val,
          name:
            typeof obj.authorName === 'string'
              ? obj.authorName
              : typeof obj.name === 'string'
                ? obj.name
                : undefined,
        },
        configuredCreatorEmail,
      );
      if (stub) results.push(stub);
    }
  }

  // 4. referredEmails array on user accounts
  if (Array.isArray(obj.referredEmails)) {
    for (const refEm of obj.referredEmails) {
      if (typeof refEm === 'string' && isLikelyEmail(refEm)) {
        const stub = buildRecoveredStub({ email: refEm }, configuredCreatorEmail);
        if (stub) results.push(stub);
      }
    }
  }

  // 5. Walk ALL object entries without artificial limits so nested users/accounts/comments/sessions/maps are never missed
  for (const [key, val] of Object.entries(obj)) {
    const decodedKeyEmail = isLikelyEmail(key)
      ? normalizeEmail(key)
      : docIdToEmail(key);

    if (decodedKeyEmail) {
      if (!NON_ACCOUNT_PLACEHOLDER_EMAILS.has(decodedKeyEmail)) {
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          const valObj = val as Record<string, unknown>;
          const norm = normalizeUserAccountRecord(
            {
              ...valObj,
              email: decodedKeyEmail,
              suspended:
                typeof valObj.reason === 'string' && typeof valObj.law === 'string'
                  ? true
                  : Boolean(valObj.suspended),
            },
            configuredCreatorEmail,
          );
          if (norm) results.push(norm);
        } else {
          const stub = buildRecoveredStub({ email: decodedKeyEmail }, configuredCreatorEmail);
          if (stub) results.push(stub);
        }
      }
    }

    if (SKIP_RECURSION_KEYS.has(key)) continue;

    if (typeof val === 'string') {
      const trimmedVal = val.trim();
      if (
        (trimmedVal.startsWith('{') || trimmedVal.startsWith('[') || trimmedVal.startsWith('"')) &&
        depth < 14
      ) {
        try {
          let nestedParsed: unknown = JSON.parse(trimmedVal);
          let unwrap = 0;
          while (typeof nestedParsed === 'string' && unwrap < 3) {
            const innerTrimmed = nestedParsed.trim();
            if (!innerTrimmed.startsWith('{') && !innerTrimmed.startsWith('[') && !innerTrimmed.startsWith('"')) {
              break;
            }
            nestedParsed = JSON.parse(innerTrimmed);
            unwrap++;
          }
          if (nestedParsed && typeof nestedParsed === 'object') {
            results.push(
              ...extractAccountsFromUnknown(
                nestedParsed,
                configuredCreatorEmail,
                depth + 1,
                visited,
              ),
            );
            continue;
          }
        } catch {
          // Fall through to plain email extraction below
        }
      }
      if (trimmedVal.includes('@')) {
        for (const em of extractEmailsFromString(trimmedVal)) {
          const stub = buildRecoveredStub({ email: em }, configuredCreatorEmail);
          if (stub) results.push(stub);
        }
      }
      continue;
    }

    if (val && typeof val === 'object') {
      results.push(
        ...extractAccountsFromUnknown(val, configuredCreatorEmail, depth + 1, visited),
      );
    }
  }

  return results;
}

export function recoverAccountsFromDomainRecords(
  records: unknown[],
  configuredCreatorEmail?: string | null,
): UserAccount[] {
  const collected: UserAccount[] = [];
  for (const item of records) {
    if (!item) continue;
    collected.push(...extractAccountsFromUnknown(item, configuredCreatorEmail));
  }
  return collected;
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

function scanBrowserStorageForAllAccounts(
  configuredCreatorEmail?: string | null,
): UserAccount[] {
  const recovered: UserAccount[] = [];
  if (typeof window === 'undefined') return recovered;

  const tryParseAndCollect = (raw: string | null) => {
    if (!raw) return;
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('{') || trimmed.startsWith('[') || trimmed.startsWith('"')) {
      try {
        let parsed: unknown = JSON.parse(trimmed);
        let unwrap = 0;
        while (typeof parsed === 'string' && unwrap < 3) {
          const innerTrimmed = parsed.trim();
          if (!innerTrimmed.startsWith('{') && !innerTrimmed.startsWith('[') && !innerTrimmed.startsWith('"')) {
            break;
          }
          parsed = JSON.parse(innerTrimmed);
          unwrap++;
        }
        if (parsed && typeof parsed === 'object') {
          recovered.push(...extractAccountsFromUnknown(parsed, configuredCreatorEmail));
          return;
        }
      } catch {
        // Fall through to string email extraction below
      }
    }
    // Extract plain email strings (e.g. session keys or serialized backups of any size)
    if (trimmed.includes('@')) {
      for (const em of extractEmailsFromString(trimmed)) {
        const stub = buildRecoveredStub({ email: em }, configuredCreatorEmail);
        if (stub) recovered.push(stub);
      }
    }
  };

  try {
    // Priority explicit reads of known current & legacy keys
    for (const key of LEGACY_USERS_DIRECTORY_KEYS) {
      tryParseAndCollect(window.localStorage.getItem(key));
    }
    for (const key of LEGACY_SINGLE_USER_KEYS) {
      tryParseAndCollect(window.localStorage.getItem(key));
    }
    tryParseAndCollect(window.localStorage.getItem(NOVELS_CACHE_STORAGE_KEY));
    tryParseAndCollect(window.localStorage.getItem(SCHEDULES_CACHE_STORAGE_KEY));
    tryParseAndCollect(window.localStorage.getItem(OPEN_READER_STORAGE_KEY));

    const rawSuspended = window.localStorage.getItem(SUSPENDED_EMAILS_STORAGE_KEY);
    if (rawSuspended) {
      try {
        const suspMap = JSON.parse(rawSuspended) as Record<string, unknown>;
        if (suspMap && typeof suspMap === 'object') {
          for (const suspEmail of Object.keys(suspMap)) {
            const stub = buildRecoveredStub(
              { email: suspEmail, suspended: true },
              configuredCreatorEmail,
            );
            if (stub) recovered.push(stub);
          }
        }
      } catch {
        // ignore
      }
    }

    // Complete unbounded scan of EVERY key in localStorage
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const rawVal = window.localStorage.getItem(key);

      if (key.startsWith(WRITING_DRAFT_PREFIX)) {
        const suffixEmail = normalizeEmail(key.slice(WRITING_DRAFT_PREFIX.length));
        let authorName = '';
        try {
          const draftParsed = JSON.parse(rawVal || '{}') as {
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
        const stub = buildRecoveredStub(
          { email: suffixEmail, name: authorName || undefined },
          configuredCreatorEmail,
        );
        if (stub) recovered.push(stub);
      } else if (key.startsWith(WRITE_UI_PREFIX)) {
        const suffixEmail = normalizeEmail(key.slice(WRITE_UI_PREFIX.length));
        const stub = buildRecoveredStub({ email: suffixEmail }, configuredCreatorEmail);
        if (stub) recovered.push(stub);
      } else if (key.startsWith(FOLLOWING_PREFIX)) {
        const suffixEmail = normalizeEmail(key.slice(FOLLOWING_PREFIX.length));
        const stub = buildRecoveredStub({ email: suffixEmail }, configuredCreatorEmail);
        if (stub) recovered.push(stub);
      } else if (key.includes('@')) {
        for (const em of extractEmailsFromString(key)) {
          const stub = buildRecoveredStub({ email: em }, configuredCreatorEmail);
          if (stub) recovered.push(stub);
        }
      } else {
        const decodedKey = docIdToEmail(key);
        if (decodedKey) {
          const stub = buildRecoveredStub({ email: decodedKey }, configuredCreatorEmail);
          if (stub) recovered.push(stub);
        }
      }

      if (rawVal) {
        tryParseAndCollect(rawVal);
      }
    }

    // Complete unbounded scan of EVERY key in sessionStorage
    if (window.sessionStorage) {
      for (let i = 0; i < window.sessionStorage.length; i++) {
        const sKey = window.sessionStorage.key(i);
        if (!sKey) continue;
        if (sKey.includes('@')) {
          for (const em of extractEmailsFromString(sKey)) {
            const stub = buildRecoveredStub({ email: em }, configuredCreatorEmail);
            if (stub) recovered.push(stub);
          }
        } else {
          const decodedSKey = docIdToEmail(sKey);
          if (decodedSKey) {
            const stub = buildRecoveredStub({ email: decodedSKey }, configuredCreatorEmail);
            if (stub) recovered.push(stub);
          }
        }
        tryParseAndCollect(window.sessionStorage.getItem(sKey));
      }
    }

    // Scan browser cookies in case any session/account email was stored there
    if (typeof document !== 'undefined' && document.cookie) {
      let decodedCookie = document.cookie;
      try {
        decodedCookie = decodeURIComponent(document.cookie);
      } catch {
        // Use raw cookie
      }
      for (const em of extractEmailsFromString(decodedCookie)) {
        const stub = buildRecoveredStub({ email: em }, configuredCreatorEmail);
        if (stub) recovered.push(stub);
      }
    }
  } catch {
    // Ignore browser storage access failures
  }

  return recovered;
}

export function migrateAndLoadUsersDirectory(
  seedUsers: UserAccount[] = [],
  configuredCreatorEmail?: string | null,
): UserAccount[] {
  const recovered = scanBrowserStorageForAllAccounts(configuredCreatorEmail);

  const merged = mergeUsersDirectoryLists(
    seedUsers,
    recovered,
    configuredCreatorEmail,
  );
  saveUsersDirectoryToStorage(merged);
  return merged;
}

export function emergencyRecoverAccountByEmail(
  rawEmail: string,
  extraRecords: unknown[] = [],
  configuredCreatorEmail?: string | null,
): UserAccount | null {
  const cleanEmail = normalizeEmail(rawEmail);
  if (!isLikelyEmail(cleanEmail)) return null;

  const storageCandidates = scanBrowserStorageForAllAccounts(configuredCreatorEmail);
  const domainCandidates = recoverAccountsFromDomainRecords(
    extraRecords,
    configuredCreatorEmail,
  );
  const allCandidates = [...storageCandidates, ...domainCandidates];

  const matchingCandidates = allCandidates.filter((u) =>
    areEmailsEquivalent(u.email, cleanEmail),
  );
  if (matchingCandidates.length === 0) return null;

  let merged = matchingCandidates[0];
  for (let i = 1; i < matchingCandidates.length; i++) {
    merged = mergeUserAccountRecords(merged, matchingCandidates[i], configuredCreatorEmail);
  }
  upsertUserInStorage(merged, configuredCreatorEmail);
  return merged;
}

export async function scanIndexedDbForAccounts(
  configuredCreatorEmail?: string | null,
): Promise<UserAccount[]> {
  if (typeof indexedDB === 'undefined') return [];
  const recovered: UserAccount[] = [];

  try {
    const dbTargets: Array<{ name: string; version?: number }> = [
      { name: 'NoctabooksOfflineDB', version: 1 },
    ];
    const seenDbNames = new Set<string>(['NoctabooksOfflineDB']);

    const idbFactory = indexedDB as IDBFactory & {
      databases?: () => Promise<Array<{ name?: string; version?: number }>>;
    };
    if (typeof idbFactory.databases === 'function') {
      try {
        const listed = await idbFactory.databases();
        for (const info of listed) {
          if (info?.name && !seenDbNames.has(info.name)) {
            seenDbNames.add(info.name);
            dbTargets.push({ name: info.name, version: info.version });
          }
        }
      } catch {
        // Ignore browsers blocking indexedDB.databases()
      }
    }

    for (const target of dbTargets) {
      try {
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          const req =
            target.name === 'NoctabooksOfflineDB'
              ? indexedDB.open(target.name, 1)
              : indexedDB.open(target.name);
          req.onupgradeneeded = () => {
            if (target.name === 'NoctabooksOfflineDB') {
              const database = req.result;
              if (!database.objectStoreNames.contains('kv_store')) {
                database.createObjectStore('kv_store');
              }
            }
          };
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });

        try {
          const storeNames = Array.from(db.objectStoreNames);
          for (const storeName of storeNames) {
            try {
              const { keys, values } = await new Promise<{
                keys: unknown[];
                values: unknown[];
              }>((resolve) => {
                const tx = db.transaction(storeName, 'readonly');
                const store = tx.objectStore(storeName);
                let resolvedKeys: unknown[] = [];
                let resolvedVals: unknown[] = [];

                const finish = () => resolve({ keys: resolvedKeys, values: resolvedVals });
                tx.oncomplete = finish;
                tx.onerror = finish;
                tx.onabort = finish;

                if (typeof store.getAll === 'function') {
                  const valsReq = store.getAll();
                  valsReq.onsuccess = () => {
                    resolvedVals = Array.isArray(valsReq.result) ? valsReq.result : [];
                  };
                }
                if (typeof store.getAllKeys === 'function') {
                  const keysReq = store.getAllKeys();
                  keysReq.onsuccess = () => {
                    resolvedKeys = Array.isArray(keysReq.result) ? keysReq.result : [];
                  };
                }
              });

              for (const k of keys) {
                if (typeof k === 'string') {
                  for (const em of extractEmailsFromString(k)) {
                    const stub = buildRecoveredStub({ email: em }, configuredCreatorEmail);
                    if (stub) recovered.push(stub);
                  }
                  const decodedKey = docIdToEmail(k);
                  if (decodedKey) {
                    const stub = buildRecoveredStub({ email: decodedKey }, configuredCreatorEmail);
                    if (stub) recovered.push(stub);
                  }
                } else if (k && typeof k === 'object') {
                  recovered.push(...extractAccountsFromUnknown(k, configuredCreatorEmail));
                }
              }

              for (const val of values) {
                if (typeof val === 'string') {
                  for (const em of extractEmailsFromString(val)) {
                    const stub = buildRecoveredStub({ email: em }, configuredCreatorEmail);
                    if (stub) recovered.push(stub);
                  }
                } else {
                  recovered.push(...extractAccountsFromUnknown(val, configuredCreatorEmail));
                }
              }
            } catch {
              // Ignore unreadable store
            }
          }
        } finally {
          db.close();
        }
      } catch {
        // Ignore unreadable IndexedDB database
      }
    }
  } catch {
    // Ignore top-level IndexedDB failure
  }

  return recovered;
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

export async function fetchUsersFromServer(
  configuredCreatorEmail?: string | null,
): Promise<UserAccount[]> {
  if (typeof fetch === 'undefined') return [];
  try {
    const res = await fetch('/api/auth/users');
    if (!res.ok) return [];
    const data = (await res.json().catch(() => ({}))) as { users?: unknown[] };
    if (!Array.isArray(data.users)) return [];
    return data.users
      .map((u) => normalizeUserAccountRecord(u, configuredCreatorEmail))
      .filter((u): u is UserAccount => Boolean(u));
  } catch {
    return [];
  }
}

export async function lookupUserOnServer(
  rawEmail: string,
  configuredCreatorEmail?: string | null,
): Promise<UserAccount | null> {
  const clean = normalizeEmail(rawEmail);
  if (!clean || typeof fetch === 'undefined') return null;
  try {
    const res = await fetch(`/api/auth/lookup?email=${encodeURIComponent(clean)}`);
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { user?: unknown };
    if (!data.user) return null;
    return normalizeUserAccountRecord(data.user, configuredCreatorEmail);
  } catch {
    return null;
  }
}

export async function syncUsersToServer(accounts: UserAccount[]): Promise<void> {
  if (typeof fetch === 'undefined' || !Array.isArray(accounts) || accounts.length === 0) {
    return;
  }
  try {
    await fetch('/api/auth/users/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ users: accounts }),
    });
  } catch {
    // Non-blocking fallback when offline or running without backend
  }
}
