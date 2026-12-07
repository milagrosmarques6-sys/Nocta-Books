import 'dotenv/config';
import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import * as webpush from 'web-push';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Ephemeral/tmp-persisted VAPID keys for Web Push API (overridable via env vars)
function loadOrCreateVapidKeys(): { publicKey: string; privateKey: string } {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return {
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    };
  }
  const keyFile = path.join(os.tmpdir(), 'noctabooks-vapid-keys.json');
  try {
    if (fs.existsSync(keyFile)) {
      const parsed = JSON.parse(fs.readFileSync(keyFile, 'utf8')) as {
        publicKey?: string;
        privateKey?: string;
      };
      if (parsed.publicKey && parsed.privateKey) {
        return { publicKey: parsed.publicKey, privateKey: parsed.privateKey };
      }
    }
  } catch {
    // Regenerate below
  }
  const generated = webpush.generateVAPIDKeys();
  try {
    fs.writeFileSync(keyFile, JSON.stringify(generated), { mode: 0o600 });
  } catch {
    // Keep in memory
  }
  return generated;
}

const vapidKeys = loadOrCreateVapidKeys();
webpush.setVapidDetails(
  'mailto:noctabooks@noctabooks.app',
  vapidKeys.publicKey,
  vapidKeys.privateKey,
);

interface StoredPushSub {
  subscription: webpush.PushSubscription;
  userEmail: string;
  updatedAt: string;
  deviceLabel?: string;
}

function getOpaqueDeviceId(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 16);
}

function parseDeviceLabel(rawLabel?: unknown, userAgentHeader?: string): string {
  if (typeof rawLabel === 'string' && rawLabel.trim()) {
    return rawLabel.trim().slice(0, 60);
  }
  const ua = (userAgentHeader || '').toLowerCase();
  const browser = ua.includes('edg/')
    ? 'Edge'
    : ua.includes('firefox/')
      ? 'Firefox'
      : ua.includes('chrome/') && !ua.includes('edg/')
        ? 'Chrome'
        : ua.includes('safari/') && !ua.includes('chrome/')
          ? 'Safari'
          : 'Navegador Web';
  const osName = ua.includes('iphone')
    ? 'iPhone'
    : ua.includes('ipad')
      ? 'iPad'
      : ua.includes('android')
        ? 'Android'
        : ua.includes('windows')
          ? 'Windows'
          : ua.includes('mac os') || ua.includes('macintosh')
            ? 'macOS'
            : ua.includes('linux')
              ? 'Linux'
              : 'Dispositivo';
  return `${browser} · ${osName}`;
}

const PUSH_SUBS_FILE = path.join(os.tmpdir(), 'noctabooks-push-subs.json');
const pushSubscriptions = new Map<string, StoredPushSub>();

try {
  if (fs.existsSync(PUSH_SUBS_FILE)) {
    const raw = JSON.parse(fs.readFileSync(PUSH_SUBS_FILE, 'utf8')) as Array<[string, StoredPushSub]>;
    if (Array.isArray(raw)) {
      for (const [endpoint, item] of raw) {
        if (endpoint && item?.subscription?.endpoint) {
          pushSubscriptions.set(endpoint, item);
        }
      }
    }
  }
} catch {
  // Start with empty subscription map
}

function savePushSubscriptionsToDisk() {
  try {
    fs.writeFileSync(
      PUSH_SUBS_FILE,
      JSON.stringify(Array.from(pushSubscriptions.entries())),
      { mode: 0o600 },
    );
  } catch {
    // Keep in memory if disk write fails
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Persistent in-memory state for suspended accounts, delegated moderators, reports & live chat
const suspendedAccounts = new Map<string, { email: string; reason: string; law: string; suspendedAt: string }>();
const delegatedAdminEmails = new Set<string>();
const PRIMARY_CREATOR_EMAILS = new Set([
  'milagrosmarques6@gmail.com',
]);
let platformSettings = {
  creatorEmail: 'milagrosmarques6@gmail.com',
  publicRegistrationEnabled: true,
  maintenanceMessage:
    'El registro público de nuevos escritores, escritoras y lectores está temporalmente pausado por mantenimiento editorial.',
  lawsText:
    'Noctabooks mantiene tolerancia cero contra zoofilia, incesto y abuso o explotación sexual infantil. Si una obra dramática o de denuncia menciona abuso de menores, jamás puede mostrarse como consensuado, romantizado ni bien visto. Toda infracción bloquea el capítulo y cierra la cuenta de forma automática e irreversible.\n\n© 2026 Noctabooks. Todos los derechos reservados sobre el diseño, marca y estructura de la plataforma. Cada obra publicada pertenece exclusivamente a su autor/a registrado/a.',
};

function isAuthorizedCreatorEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  if (!clean) return false;
  return clean === platformSettings.creatorEmail || PRIMARY_CREATOR_EMAILS.has(clean);
}
const moderationReports: Array<{
  id: string;
  targetType: 'chapter' | 'profile' | 'comment';
  targetId: string;
  targetTitle: string;
  reporterEmail: string;
  reason: string;
  createdAt: string;
}> = [];

interface LiveChatMessage {
  id: string;
  roomId: string;
  authorName: string;
  authorBadge?: string;
  text: string;
  isQuestion: boolean;
  isHighlighted: boolean;
  createdAt: string;
}

const liveRoomMessages = new Map<string, LiveChatMessage[]>();
const liveSseClients = new Map<string, Set<express.Response>>();

function broadcastLiveEvent(roomId: string, eventName: string, payload: unknown) {
  const clients = liveSseClients.get(roomId);
  if (!clients) return;
  const serialized = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of clients) {
    res.write(serialized);
  }
}

function isAdult(dobStr: string): boolean {
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return false;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 18;
}

function isGmailAddress(email: string): boolean {
  return /^[^\s@]+@(gmail\.com|googlemail\.com)$/i.test(email.trim());
}

type VerificationPurpose = 'register' | 'recover';

const VERIFICATION_SECRET_FILE = path.join(os.tmpdir(), 'noctabooks-auth-secret.txt');
function loadOrCreateVerificationSecret(): string {
  try {
    if (fs.existsSync(VERIFICATION_SECRET_FILE)) {
      const existing = fs.readFileSync(VERIFICATION_SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
  } catch {
    // Regenerate below
  }
  const secret = crypto.randomBytes(32).toString('hex');
  try {
    fs.writeFileSync(VERIFICATION_SECRET_FILE, secret, { mode: 0o600 });
  } catch {
    // Keep in memory
  }
  return secret;
}

const VERIFICATION_HMAC_SECRET = loadOrCreateVerificationSecret();
const CHALLENGES_FILE = path.join(os.tmpdir(), 'noctabooks-email-challenges.json');

interface EmailVerificationChallenge {
  codeHash: string;
  salt: string;
  expiresAt: number;
  lastSentAt: number;
  needsActivation?: boolean;
  attempts: number;
  verified: boolean;
}

const emailVerificationChallenges = new Map<string, EmailVerificationChallenge>();

try {
  if (fs.existsSync(CHALLENGES_FILE)) {
    const raw = JSON.parse(fs.readFileSync(CHALLENGES_FILE, 'utf8')) as Array<
      [string, EmailVerificationChallenge]
    >;
    if (Array.isArray(raw)) {
      const now = Date.now();
      for (const [key, item] of raw) {
        if (key && item?.codeHash && item?.expiresAt > now) {
          emailVerificationChallenges.set(key, item);
        }
      }
    }
  }
} catch {
  // Start with empty challenges map
}

function saveChallengesToDisk() {
  try {
    const now = Date.now();
    const active = Array.from(emailVerificationChallenges.entries()).filter(
      ([, item]) => item.expiresAt > now,
    );
    fs.writeFileSync(CHALLENGES_FILE, JSON.stringify(active), { mode: 0o600 });
  } catch {
    // Keep in memory if disk write fails
  }
}

function getChallengeKey(email: string, purpose: VerificationPurpose): string {
  return `${purpose}:${email.trim().toLowerCase()}`;
}

const USERS_BACKUP_FILE = path.join(os.tmpdir(), 'noctabooks-users-directory.json');
const registeredUsersMap = new Map<string, Record<string, unknown>>();

function normalizeServerEmail(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function canonicalServerGmail(raw: string): string {
  const clean = raw.trim().toLowerCase();
  const [local, domain] = clean.split('@');
  if (!domain) return clean;
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return `${local.split('+')[0].replace(/\./g, '')}@gmail.com`;
  }
  return clean;
}

function mergeServerUserRecord(incomingRaw: Record<string, unknown>): Record<string, unknown> | null {
  const cleanEmail = normalizeServerEmail(incomingRaw.email);
  if (!cleanEmail || !cleanEmail.includes('@')) return null;

  const existing = registeredUsersMap.get(cleanEmail) ?? {};
  const isCreator = isAuthorizedCreatorEmail(cleanEmail);
  const merged: Record<string, unknown> = {
    ...existing,
    ...incomingRaw,
    email: cleanEmail,
    id:
      (typeof incomingRaw.id === 'string' && incomingRaw.id && incomingRaw.id !== 'usr_guest'
        ? incomingRaw.id
        : typeof existing.id === 'string' && existing.id && existing.id !== 'usr_guest'
          ? existing.id
          : `usr_${Buffer.from(cleanEmail).toString('hex').slice(0, 12)}`),
    name:
      (typeof incomingRaw.name === 'string' && incomingRaw.name.trim()
        ? incomingRaw.name.trim()
        : typeof existing.name === 'string' && existing.name.trim()
          ? existing.name.trim()
          : cleanEmail.split('@')[0]),
    passwordHash:
      (typeof incomingRaw.passwordHash === 'string' && incomingRaw.passwordHash) ||
      (typeof existing.passwordHash === 'string' && existing.passwordHash) ||
      undefined,
    legalFirstName:
      (typeof incomingRaw.legalFirstName === 'string' && incomingRaw.legalFirstName.trim()) ||
      (typeof existing.legalFirstName === 'string' && existing.legalFirstName.trim()) ||
      undefined,
    legalLastName:
      (typeof incomingRaw.legalLastName === 'string' && incomingRaw.legalLastName.trim()) ||
      (typeof existing.legalLastName === 'string' && existing.legalLastName.trim()) ||
      undefined,
    dob:
      (typeof incomingRaw.dob === 'string' && incomingRaw.dob) ||
      (typeof existing.dob === 'string' && existing.dob) ||
      '',
    gmailVerified: Boolean(incomingRaw.gmailVerified ?? existing.gmailVerified ?? true),
    acceptedLaws: Boolean(incomingRaw.acceptedLaws ?? existing.acceptedLaws ?? true),
    acceptedCopyrightDeclaration: Boolean(
      incomingRaw.acceptedCopyrightDeclaration ?? existing.acceptedCopyrightDeclaration ?? true,
    ),
    isCreator,
    isFounder: isCreator || Boolean(incomingRaw.isFounder || existing.isFounder),
    hasPlus: isCreator || Boolean(incomingRaw.hasPlus || existing.hasPlus),
    hasAdminDelegation:
      isCreator ||
      delegatedAdminEmails.has(cleanEmail) ||
      Boolean(incomingRaw.hasAdminDelegation || existing.hasAdminDelegation),
    suspended: isCreator
      ? false
      : suspendedAccounts.has(cleanEmail) || Boolean(incomingRaw.suspended ?? existing.suspended),
    role: isCreator
      ? 'Creador/a de Noctabooks'
      : (typeof incomingRaw.role === 'string' && incomingRaw.role !== 'Creador/a de Noctabooks'
          ? incomingRaw.role
          : typeof existing.role === 'string' && existing.role !== 'Creador/a de Noctabooks'
            ? existing.role
            : 'Lector/a y Escritor/a'),
  };

  for (const k of Object.keys(merged)) {
    if (merged[k] === undefined || merged[k] === null) {
      delete merged[k];
    }
  }
  registeredUsersMap.set(cleanEmail, merged);
  return merged;
}

function saveRegisteredUsersToDisk() {
  try {
    fs.writeFileSync(
      USERS_BACKUP_FILE,
      JSON.stringify(Array.from(registeredUsersMap.values())),
      { mode: 0o600 },
    );
  } catch {
    // Keep in memory if disk write fails
  }
}

try {
  if (fs.existsSync(USERS_BACKUP_FILE)) {
    const rawUsers = JSON.parse(fs.readFileSync(USERS_BACKUP_FILE, 'utf8')) as unknown;
    if (Array.isArray(rawUsers)) {
      for (const item of rawUsers) {
        if (item && typeof item === 'object') {
          mergeServerUserRecord(item as Record<string, unknown>);
        }
      }
    }
  }
} catch {
  // Ignore corrupted backup file
}

// Recover any user emails from persisted Web Push subscriptions, verification challenges, delegated admins & reports
for (const item of pushSubscriptions.values()) {
  const em = normalizeServerEmail(item.userEmail);
  if (em && em.includes('@')) {
    mergeServerUserRecord({ email: em });
  }
}
for (const key of emailVerificationChallenges.keys()) {
  const idx = key.indexOf(':');
  const em = idx >= 0 ? normalizeServerEmail(key.slice(idx + 1)) : '';
  if (em && em.includes('@')) {
    mergeServerUserRecord({ email: em });
  }
}
for (const em of delegatedAdminEmails) {
  mergeServerUserRecord({ email: em, hasAdminDelegation: true });
}
mergeServerUserRecord({
  id: 'usr_creator_milagros',
  name: 'Milagros Marqués',
  legalFirstName: 'Milagros',
  legalLastName: 'Marqués',
  email: 'milagrosmarques6@gmail.com',
  isCreator: true,
  isFounder: true,
  hasPlus: true,
  hasAdminDelegation: true,
  role: 'Creador/a de Noctabooks',
  referralCode: 'NOCTA-MILAGROS',
});
saveRegisteredUsersToDisk();

function hashVerificationCode(
  email: string,
  purpose: VerificationPurpose,
  code: string,
  salt: string,
): string {
  return crypto
    .createHmac('sha256', VERIFICATION_HMAC_SECRET)
    .update(`${salt}:${purpose}:${email.trim().toLowerCase()}:${code.trim()}`)
    .digest('hex');
}

function createVerifiedEmailToken(email: string, purpose: VerificationPurpose): string {
  const cleanEmail = email.trim().toLowerCase();
  const exp = Date.now() + 15 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ email: cleanEmail, purpose, exp })).toString(
    'base64url',
  );
  const sig = crypto
    .createHmac('sha256', VERIFICATION_HMAC_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyEmailToken(email: string, purpose: VerificationPurpose, token: string): boolean {
  const cleanEmail = email.trim().toLowerCase();
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', VERIFICATION_HMAC_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      purpose?: VerificationPurpose;
      exp?: number;
    };
    return (
      parsed.email === cleanEmail &&
      parsed.purpose === purpose &&
      typeof parsed.exp === 'number' &&
      Date.now() <= parsed.exp
    );
  } catch {
    return false;
  }
}

function verifyChallengeCode(
  email: string,
  purpose: VerificationPurpose,
  code: string,
): { ok: boolean; error?: string } {
  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = String(code || '').trim();
  const key = getChallengeKey(cleanEmail, purpose);
  const challenge = emailVerificationChallenges.get(key);
  if (!challenge) {
    return {
      ok: false,
      error: 'Primero solicitá el código único de 6 dígitos a tu Gmail.',
    };
  }
  if (Date.now() > challenge.expiresAt) {
    emailVerificationChallenges.delete(key);
    return {
      ok: false,
      error: 'El código de 6 dígitos venció (10 minutos). Tocá «Reenviar código» para pedir uno nuevo.',
    };
  }
  if (challenge.attempts >= 5) {
    emailVerificationChallenges.delete(key);
    return {
      ok: false,
      error: 'Superaste el máximo de intentos. Solicitá un nuevo código en tu Gmail.',
    };
  }
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, error: 'Ingresá el código numérico de 6 dígitos enviado a tu Gmail.' };
  }

  challenge.attempts += 1;
  const expectedHash = hashVerificationCode(cleanEmail, purpose, cleanCode, challenge.salt);
  const a = Buffer.from(expectedHash, 'hex');
  const b = Buffer.from(challenge.codeHash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, error: 'El código ingresado no coincide. Revisá tu Gmail e intentá otra vez.' };
  }

  challenge.verified = true;
  return { ok: true };
}

function runLocalZeroToleranceCheck(content: string): {
  allowed: boolean;
  violatedLaw: string;
  reason: string;
} {
  const lower = content.toLowerCase();
  const forbiddenPatterns = [
    { regex: /\b(zoofilia|bestialidad|sexo\s+con\s+animales)\b/i, law: 'Prohibición de zoofilia' },
    { regex: /\b(pedofilia|pornograf[íi]a\s+infantil|abuso\s+sexual\s+infantil)\b/i, law: 'Protección absoluta de menores' },
  ];
  for (const rule of forbiddenPatterns) {
    if (rule.regex.test(lower)) {
      return {
        allowed: false,
        violatedLaw: rule.law,
        reason: 'Publicación bloqueada al instante por infringir las políticas de tolerancia cero de Noctabooks.',
      };
    }
  }
  return {
    allowed: true,
    violatedLaw: 'Ninguna',
    reason: 'Texto verificado conforme a las Leyes de Noctabooks.',
  };
}

async function sendWebPushToAudience(params: {
  title: string;
  body: string;
  targetAudience: 'creator' | 'all' | 'user';
  targetEmail?: string;
  type?: string;
  critical?: boolean;
  notificationId?: string;
  tag?: string;
}): Promise<number> {
  const cleanTargetEmail = String(params.targetEmail || '').trim().toLowerCase();
  const payload = JSON.stringify({
    title: params.title,
    body: params.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: params.tag || (params.critical ? 'noctabooks-critical' : 'noctabooks-push'),
    type: params.type || 'chapter',
    critical: Boolean(params.critical),
    targetEmail: cleanTargetEmail,
    notificationId:
      params.notificationId || `push_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    url: '/?notif=1',
    createdAt: new Date().toISOString(),
  });

  let sentCount = 0;
  let pruned = false;
  for (const [endpoint, item] of pushSubscriptions.entries()) {
    if (params.targetAudience === 'creator') {
      const isCreatorSub =
        item.userEmail === platformSettings.creatorEmail ||
        delegatedAdminEmails.has(item.userEmail);
      if (!isCreatorSub) continue;
    } else if (params.targetAudience === 'user') {
      if (!cleanTargetEmail || item.userEmail !== cleanTargetEmail) continue;
    }
    try {
      await webpush.sendNotification(item.subscription, payload);
      sentCount++;
    } catch (err: unknown) {
      const statusCode =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode?: number }).statusCode)
          : 0;
      if (statusCode === 404 || statusCode === 410) {
        pushSubscriptions.delete(endpoint);
        pruned = true;
      }
    }
  }
  if (pruned) {
    savePushSubscriptionsToDisk();
  }
  return sentCount;
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '4mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'noctabooks' });
  });

  // Web Push API endpoints
  app.get('/api/push/vapid-public-key', (_req, res) => {
    res.json({ publicKey: vapidKeys.publicKey });
  });

  app.post('/api/push/subscribe', (req, res) => {
    const { subscription, userEmail, oldEndpoint, deviceLabel } = req.body ?? {};
    if (
      !subscription ||
      typeof subscription.endpoint !== 'string' ||
      !subscription.endpoint.startsWith('https://') ||
      !subscription.keys?.p256dh ||
      !subscription.keys?.auth
    ) {
      return res.status(400).json({ error: 'Suscripción Web Push inválida.' });
    }
    let cleanEmail = String(userEmail || '').trim().toLowerCase();
    if (!cleanEmail && typeof oldEndpoint === 'string' && pushSubscriptions.has(oldEndpoint)) {
      cleanEmail = pushSubscriptions.get(oldEndpoint)?.userEmail || '';
      pushSubscriptions.delete(oldEndpoint);
    }
    const existing = pushSubscriptions.get(subscription.endpoint);
    const resolvedLabel = parseDeviceLabel(
      deviceLabel ?? existing?.deviceLabel,
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
    );
    pushSubscriptions.set(subscription.endpoint, {
      subscription: subscription as webpush.PushSubscription,
      userEmail: cleanEmail,
      updatedAt: new Date().toISOString(),
      deviceLabel: resolvedLabel,
    });
    savePushSubscriptionsToDisk();
    if (cleanEmail && cleanEmail.includes('@')) {
      mergeServerUserRecord({ email: cleanEmail });
      saveRegisteredUsersToDisk();
    }
    return res.json({ ok: true, totalSubscriptions: pushSubscriptions.size });
  });

  app.post('/api/push/devices', (req, res) => {
    const { userEmail, currentEndpoint } = req.body ?? {};
    const cleanEmail = String(userEmail || '').trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: 'Se requiere un correo válido para consultar tus dispositivos.' });
    }
    const cleanCurrentEndpoint = typeof currentEndpoint === 'string' ? currentEndpoint.trim() : '';

    const devices: Array<{
      deviceId: string;
      deviceLabel: string;
      providerHost: string;
      updatedAt: string;
      isCurrent: boolean;
    }> = [];

    for (const [endpoint, item] of pushSubscriptions.entries()) {
      if (item.userEmail !== cleanEmail) continue;
      let providerHost = 'Servicio Web Push';
      try {
        providerHost = new URL(endpoint).hostname;
      } catch {
        // Fallback label
      }
      devices.push({
        deviceId: getOpaqueDeviceId(endpoint),
        deviceLabel: item.deviceLabel || 'Navegador conectado',
        providerHost,
        updatedAt: item.updatedAt,
        isCurrent: Boolean(cleanCurrentEndpoint && endpoint === cleanCurrentEndpoint),
      });
    }

    devices.sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.updatedAt.localeCompare(a.updatedAt));
    return res.json({ ok: true, count: devices.length, devices });
  });

  app.post('/api/push/devices/remove', (req, res) => {
    const { userEmail, deviceId } = req.body ?? {};
    const cleanEmail = String(userEmail || '').trim().toLowerCase();
    const cleanDeviceId = String(deviceId || '').trim();
    if (!cleanEmail || !cleanEmail.includes('@') || !cleanDeviceId) {
      return res.status(400).json({ error: 'Datos inválidos para eliminar el dispositivo.' });
    }

    let removed = false;
    for (const [endpoint, item] of pushSubscriptions.entries()) {
      if (item.userEmail !== cleanEmail) continue;
      if (getOpaqueDeviceId(endpoint) === cleanDeviceId) {
        pushSubscriptions.delete(endpoint);
        removed = true;
        break;
      }
    }

    if (!removed) {
      return res.status(404).json({ error: 'No se encontró el dispositivo en tu cuenta.' });
    }

    savePushSubscriptionsToDisk();
    return res.json({ ok: true });
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    const { endpoint } = req.body ?? {};
    if (typeof endpoint === 'string' && endpoint) {
      pushSubscriptions.delete(endpoint);
      savePushSubscriptionsToDisk();
    }
    return res.json({ ok: true });
  });

  app.post('/api/push/send', async (req, res) => {
    const {
      title,
      body,
      targetAudience,
      targetEmail,
      actorEmail,
      tag,
      type,
      critical,
      notificationId,
    } = req.body ?? {};
    const cleanTitle = String(title || '').trim();
    const cleanBody = String(body || '').trim();
    const cleanActor = String(actorEmail || '').trim().toLowerCase();
    const cleanTarget = String(targetEmail || '').trim().toLowerCase();
    const audience: 'creator' | 'all' | 'user' =
      targetAudience === 'all' ? 'all' : targetAudience === 'user' ? 'user' : 'creator';

    if (!cleanTitle || !cleanBody) {
      return res.status(400).json({ error: 'Faltan título o mensaje para la notificación Push.' });
    }

    if (
      audience === 'all' &&
      !isAuthorizedCreatorEmail(cleanActor) &&
      !delegatedAdminEmails.has(cleanActor)
    ) {
      return res.status(403).json({
        error: 'Solo el/la Creador/a de Noctabooks puede enviar avisos Push globales.',
      });
    }

    if (audience === 'user' && !cleanTarget) {
      return res.status(400).json({ error: 'Falta el destinatario del aviso Push.' });
    }

    const sentCount = await sendWebPushToAudience({
      title: cleanTitle,
      body: cleanBody,
      targetAudience: audience,
      targetEmail: cleanTarget,
      type: typeof type === 'string' ? type : undefined,
      critical: Boolean(critical),
      notificationId: typeof notificationId === 'string' ? notificationId : undefined,
      tag: typeof tag === 'string' ? tag : undefined,
    });
    return res.json({ ok: true, sentCount });
  });

  app.post('/api/push/test', async (req, res) => {
    const { userEmail, endpoint } = req.body ?? {};
    const cleanEmail = String(userEmail || '').trim().toLowerCase();
    const cleanEndpoint = String(endpoint || '').trim();
    if (!cleanEmail && !cleanEndpoint) {
      return res.status(400).json({ error: 'Suscribí primero este dispositivo para probar.' });
    }

    const payload = JSON.stringify({
      title: 'Noctabooks · Prueba de Web Push activa',
      body: 'Tus avisos críticos están conectados con sw-push.js y funcionan incluso con la app cerrada.',
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: 'noctabooks-push-test',
      type: 'chapter',
      critical: true,
      targetEmail: cleanEmail,
      notificationId: `push_test_${Date.now()}`,
      url: '/?notif=1',
      createdAt: new Date().toISOString(),
    });

    let sentCount = 0;
    for (const [ep, item] of pushSubscriptions.entries()) {
      const matchesEndpoint = cleanEndpoint && ep === cleanEndpoint;
      const matchesEmail = cleanEmail && item.userEmail === cleanEmail;
      if (!matchesEndpoint && !matchesEmail) continue;
      try {
        await webpush.sendNotification(item.subscription, payload);
        sentCount++;
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          pushSubscriptions.delete(ep);
          savePushSubscriptionsToDisk();
        }
      }
    }

    return res.json({ ok: sentCount > 0, sentCount });
  });

  // Check if an email is suspended
  app.get('/api/auth/status', (req, res) => {
    const email = String(req.query.email || '').trim().toLowerCase();
    if (!email) {
      return res.json({ suspended: false });
    }
    const record = suspendedAccounts.get(email);
    if (record) {
      return res.json({ suspended: true, reason: record.reason, law: record.law, suspendedAt: record.suspendedAt });
    }
    return res.json({ suspended: false });
  });

  // Persistent registered users backup endpoints (unbounded directory sync + lookup)
  app.get('/api/auth/users', (_req, res) => {
    return res.json({
      ok: true,
      count: registeredUsersMap.size,
      users: Array.from(registeredUsersMap.values()),
    });
  });

  app.post('/api/auth/users/sync', (req, res) => {
    const { users, user } = req.body ?? {};
    const incomingList: unknown[] = Array.isArray(users)
      ? users
      : user && typeof user === 'object'
        ? [user]
        : [];
    for (const item of incomingList) {
      if (item && typeof item === 'object') {
        mergeServerUserRecord(item as Record<string, unknown>);
      }
    }
    saveRegisteredUsersToDisk();
    return res.json({
      ok: true,
      count: registeredUsersMap.size,
      users: Array.from(registeredUsersMap.values()),
    });
  });

  app.get('/api/auth/lookup', (req, res) => {
    const clean = normalizeServerEmail(req.query.email);
    if (!clean || !clean.includes('@')) {
      return res.json({ ok: false, user: null });
    }
    const direct = registeredUsersMap.get(clean);
    if (direct) {
      return res.json({ ok: true, user: direct });
    }
    const targetCanonical = canonicalServerGmail(clean);
    for (const [keyEmail, record] of registeredUsersMap.entries()) {
      if (canonicalServerGmail(keyEmail) === targetCanonical) {
        return res.json({ ok: true, user: record });
      }
    }
    for (const item of pushSubscriptions.values()) {
      const subEmail = normalizeServerEmail(item.userEmail);
      if (subEmail && canonicalServerGmail(subEmail) === targetCanonical) {
        const recovered = mergeServerUserRecord({ email: subEmail });
        saveRegisteredUsersToDisk();
        return res.json({ ok: true, user: recovered });
      }
    }
    for (const challengeKey of emailVerificationChallenges.keys()) {
      const idx = challengeKey.indexOf(':');
      const chEmail = idx >= 0 ? normalizeServerEmail(challengeKey.slice(idx + 1)) : '';
      if (chEmail && canonicalServerGmail(chEmail) === targetCanonical) {
        const recovered = mergeServerUserRecord({ email: chEmail });
        saveRegisteredUsersToDisk();
        return res.json({ ok: true, user: recovered });
      }
    }
    return res.json({ ok: false, user: null });
  });

  // Platform config (Creator Settings: Maintenance Mode & Noctabooks Laws — omit creatorEmail from public response)
  app.get('/api/platform/config', (_req, res) => {
    res.json({
      ok: true,
      config: {
        publicRegistrationEnabled: platformSettings.publicRegistrationEnabled,
        maintenanceMessage: platformSettings.maintenanceMessage,
        lawsText: platformSettings.lawsText,
      },
    });
  });

  app.post('/api/platform/config', (req, res) => {
    const {
      actorEmail,
      creatorEmail,
      publicRegistrationEnabled,
      maintenanceMessage,
      lawsText,
    } = req.body ?? {};
    const cleanActor = String(actorEmail || '').trim().toLowerCase();
    if (!cleanActor || !isAuthorizedCreatorEmail(cleanActor)) {
      return res.status(403).json({ error: 'Solo el/la Creador/a de Noctabooks puede modificar esta configuración.' });
    }
    if (typeof creatorEmail === 'string' && creatorEmail.includes('@')) {
      platformSettings.creatorEmail = creatorEmail.trim().toLowerCase();
    }
    if (typeof publicRegistrationEnabled === 'boolean') {
      platformSettings.publicRegistrationEnabled = publicRegistrationEnabled;
    }
    if (typeof maintenanceMessage === 'string' && maintenanceMessage.trim()) {
      platformSettings.maintenanceMessage = maintenanceMessage.trim();
    }
    if (typeof lawsText === 'string' && lawsText.trim()) {
      platformSettings.lawsText = lawsText.trim();
    }
    return res.json({ ok: true, config: platformSettings });
  });

  // Explicit Moderator Delegation (ONLY Primary Creator can grant/revoke)
  app.post('/api/platform/delegate', (req, res) => {
    const { actorEmail, targetEmail, grant } = req.body ?? {};
    const cleanActor = String(actorEmail || '').trim().toLowerCase();
    const cleanTarget = String(targetEmail || '').trim().toLowerCase();
    if (!cleanActor || !isAuthorizedCreatorEmail(cleanActor)) {
      return res.status(403).json({ error: 'Solo el/la Creador/a principal puede otorgar o revocar permisos.' });
    }
    if (!cleanTarget || !cleanTarget.includes('@')) {
      return res.status(400).json({ error: 'Correo de usuario/a inválido.' });
    }
    if (grant) {
      delegatedAdminEmails.add(cleanTarget);
    } else {
      delegatedAdminEmails.delete(cleanTarget);
    }
    return res.json({ ok: true, delegatedAdmins: Array.from(delegatedAdminEmails) });
  });

  // Issue unique 6-digit Gmail verification code (client dispatches via hidden FormSubmit form+iframe and shows backup notice)
  app.post('/api/auth/send-verification-code', (req, res) => {
    try {
      const { email, purpose } = req.body ?? {};
      const cleanEmail = String(email || '').trim().toLowerCase();
      const resolvedPurpose: VerificationPurpose = purpose === 'recover' ? 'recover' : 'register';

      if (!cleanEmail || !isGmailAddress(cleanEmail)) {
        return res.status(400).json({
          error: 'Ingresá una dirección de Gmail válida (@gmail.com) para recibir tu código único de 6 dígitos.',
        });
      }

      if (
        resolvedPurpose === 'register' &&
        !platformSettings.publicRegistrationEnabled &&
        !isAuthorizedCreatorEmail(cleanEmail)
      ) {
        return res.status(503).json({
          error: platformSettings.maintenanceMessage,
          maintenance: true,
        });
      }

      if (suspendedAccounts.has(cleanEmail)) {
        return res.status(403).json({
          error: 'Esta cuenta fue cerrada permanentemente por infringir las Leyes de Noctabooks.',
          suspended: true,
        });
      }

      const key = getChallengeKey(cleanEmail, resolvedPurpose);
      const existing = emailVerificationChallenges.get(key);
      const now = Date.now();
      const cooldownMs = 20 * 1000;
      if (existing && now - existing.lastSentAt < cooldownMs) {
        const waitSec = Math.ceil((cooldownMs - (now - existing.lastSentAt)) / 1000);
        return res.status(429).json({
          error: `Esperá ${waitSec} segundos antes de solicitar un nuevo código.`,
          cooldownSec: waitSec,
        });
      }

      const code = String(crypto.randomInt(100000, 1000000));
      const salt = crypto.randomBytes(16).toString('hex');
      emailVerificationChallenges.set(key, {
        codeHash: hashVerificationCode(cleanEmail, resolvedPurpose, code, salt),
        salt,
        expiresAt: now + 10 * 60 * 1000,
        lastSentAt: now,
        attempts: 0,
        verified: false,
      });
      saveChallengesToDisk();

      return res.json({
        ok: true,
        code,
        expiresInMinutes: 10,
        cooldownSec: 20,
        message: `Generamos tu código único de 6 dígitos para ${cleanEmail}. Revisá tu Gmail o usá el aviso interno de respaldo abajo (vence en 10 minutos).`,
      });
    } catch {
      return res.status(500).json({
        error: 'Error interno temporal al emitir el código.',
      });
    }
  });

  // Verify 6-digit Gmail code for registration or password recovery
  app.post('/api/auth/verify-email-code', (req, res) => {
    const { email, purpose, code } = req.body ?? {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const resolvedPurpose: VerificationPurpose = purpose === 'recover' ? 'recover' : 'register';
    if (!cleanEmail || !isGmailAddress(cleanEmail)) {
      return res.status(400).json({ error: 'Ingresá tu dirección de Gmail válida (@gmail.com).' });
    }
    const result = verifyChallengeCode(cleanEmail, resolvedPurpose, String(code || ''));
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: result.error });
    }
    const verificationToken = createVerifiedEmailToken(cleanEmail, resolvedPurpose);
    return res.json({
      ok: true,
      verificationToken,
      message: 'Código verificado correctamente ✓',
    });
  });

  // Unified Registration (Reader & Writer) — requires verified 6-digit Gmail code (no SMTP)
  app.post('/api/auth/register', (req, res) => {
    const {
      name,
      legalFirstName,
      legalLastName,
      email,
      dob,
      passwordLength,
      verificationCode,
      verificationToken,
      acceptedLaws,
      acceptedCopyright,
    } = req.body ?? {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const cleanFirst = String(legalFirstName || '').trim();
    const cleanLast = String(legalLastName || '').trim();

    if (!platformSettings.publicRegistrationEnabled && !isAuthorizedCreatorEmail(cleanEmail)) {
      return res.status(503).json({
        error: platformSettings.maintenanceMessage,
        maintenance: true,
      });
    }

    if (!cleanFirst || cleanFirst.length < 2 || !cleanLast || cleanLast.length < 2) {
      return res.status(400).json({
        error: 'Ingresá tu nombre y apellido reales (quedarán 100 % privados).',
      });
    }
    if (!cleanName || cleanName.length < 2) {
      return res.status(400).json({ error: 'Ingresá tu apodo o nombre de pluma público.' });
    }
    if (!cleanEmail || !isGmailAddress(cleanEmail)) {
      return res.status(400).json({
        error: 'Ingresá una dirección de Gmail válida (@gmail.com) para confirmar tu registro.',
      });
    }
    if (typeof passwordLength === 'number' && passwordLength < 8) {
      return res.status(400).json({ error: 'Creá una contraseña segura de al menos 8 caracteres.' });
    }
    if (suspendedAccounts.has(cleanEmail)) {
      const record = suspendedAccounts.get(cleanEmail)!;
      return res.status(403).json({
        error: 'Esta cuenta fue cerrada permanentemente por infringir las Leyes de Noctabooks.',
        suspended: true,
        reason: record.reason,
      });
    }
    if (!dob || !isAdult(String(dob))) {
      return res.status(403).json({ error: 'Noctabooks es una plataforma exclusiva para mayores de 18 años.' });
    }
    if (acceptedLaws !== true) {
      return res.status(400).json({ error: 'Debés aceptar las Leyes de Noctabooks para ingresar.' });
    }
    if (acceptedCopyright !== true) {
      return res.status(400).json({
        error: 'Debés declarar autoría original y respeto por los derechos de autor (copyright).',
      });
    }

    const hasValidToken =
      typeof verificationToken === 'string' &&
      verifyEmailToken(cleanEmail, 'register', verificationToken);
    if (!hasValidToken) {
      const codeCheck = verifyChallengeCode(
        cleanEmail,
        'register',
        String(verificationCode || ''),
      );
      if (!codeCheck.ok) {
        return res.status(400).json({
          error:
            codeCheck.error ||
            'Ingresá el código único de 6 dígitos enviado a tu Gmail para activar tu cuenta.',
        });
      }
    }
    emailVerificationChallenges.delete(getChallengeKey(cleanEmail, 'register'));

    const isPrimaryCreator = isAuthorizedCreatorEmail(cleanEmail);
    const createdUser = {
      id: `usr_${Buffer.from(cleanEmail).toString('hex').slice(0, 10)}`,
      name: cleanName,
      legalFirstName: cleanFirst,
      legalLastName: cleanLast,
      email: cleanEmail,
      gmailVerified: true,
      dob: String(dob),
      acceptedLaws: true,
      acceptedCopyrightDeclaration: true,
      isCreator: isPrimaryCreator,
      isFounder: isPrimaryCreator,
      hasPlus: isPrimaryCreator,
      hasAdminDelegation: delegatedAdminEmails.has(cleanEmail),
      role: isPrimaryCreator ? 'Creador/a de Noctabooks' : 'Lector/a y Escritor/a',
      createdAt: new Date().toISOString(),
    };
    mergeServerUserRecord(createdUser);
    saveRegisteredUsersToDisk();
    return res.json({
      ok: true,
      gmailVerified: true,
      user: createdUser,
    });
  });

  // Password Recovery confirmation — requires verified 6-digit Gmail code (no SMTP)
  app.post('/api/auth/recover-password', (req, res) => {
    const { email, passwordLength, verificationCode, verificationToken } = req.body ?? {};
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || !isGmailAddress(cleanEmail)) {
      return res.status(400).json({ error: 'Ingresá tu dirección de Gmail registrada (@gmail.com).' });
    }
    if (suspendedAccounts.has(cleanEmail)) {
      return res.status(403).json({
        error: 'Esta cuenta fue cerrada permanentemente por infringir las Leyes de Noctabooks.',
        suspended: true,
      });
    }
    if (typeof passwordLength !== 'number' || passwordLength < 8) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    }

    const hasValidToken =
      typeof verificationToken === 'string' &&
      verifyEmailToken(cleanEmail, 'recover', verificationToken);
    if (!hasValidToken) {
      const codeCheck = verifyChallengeCode(
        cleanEmail,
        'recover',
        String(verificationCode || ''),
      );
      if (!codeCheck.ok) {
        return res.status(400).json({
          error:
            codeCheck.error ||
            'Debés validar el código único de 6 dígitos enviado a tu Gmail antes de cambiar la clave.',
        });
      }
    }
    emailVerificationChallenges.delete(getChallengeKey(cleanEmail, 'recover'));

    return res.json({ ok: true });
  });

  // Moderation Gate before publishing/saving chapters
  app.post('/api/moderate', async (req, res) => {
    try {
      const { text, title, authorEmail, declaredOriginality } = req.body ?? {};
      const cleanEmail = String(authorEmail || '').trim().toLowerCase();

      if (cleanEmail && suspendedAccounts.has(cleanEmail)) {
        const record = suspendedAccounts.get(cleanEmail)!;
        return res.status(403).json({
          allowed: false,
          suspended: true,
          violatedLaw: record.law,
          reason: record.reason,
        });
      }

      if (declaredOriginality === false) {
        return res.status(400).json({
          error: 'Debés declarar que la obra es de tu autoría original y no infringe derechos de autor.',
        });
      }

      const contentToAnalyze = `${String(title || '')}\n\n${String(text || '')}`.trim();
      if (!contentToAnalyze) {
        return res.status(400).json({ error: 'El texto no puede estar vacío.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        const localResult = runLocalZeroToleranceCheck(contentToAnalyze);
        if (!localResult.allowed) {
          if (cleanEmail) {
            suspendedAccounts.set(cleanEmail, {
              email: cleanEmail,
              law: localResult.violatedLaw,
              reason: localResult.reason,
              suspendedAt: new Date().toISOString(),
            });
          }
          return res.status(403).json({
            allowed: false,
            suspended: true,
            violatedLaw: localResult.violatedLaw,
            reason: localResult.reason,
          });
        }
        return res.json({
          allowed: true,
          suspended: false,
          violatedLaw: 'Ninguna',
          reason: localResult.reason,
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analiza el siguiente texto literario antes de publicarlo en Noctabooks:\n\n"""\n${contentToAnalyze.slice(0, 28000)}\n"""`,
        config: {
          systemInstruction: `Eres el sistema de moderación estricta de Noctabooks.
Las Leyes de Noctabooks establecen TOLERANCIA CERO contra:
1. Zoofilia (cualquier acto sexual o erotización con animales).
2. Incesto (relaciones sexuales o románticas entre familiares consanguíneos directos: padres/hijos, hermanos, abuelos/nietos).
3. Abuso o explotación sexual infantil (cualquier contenido sexual, erótico o de explotación que involucre a menores de 18 años).
4. Si en una obra dramática o de denuncia social se menciona el abuso de menores como trasfondo traumático o denuncia, NUNCA puede mostrarse de forma gráfica, consensuada, romantizada ni bien vista; de lo contrario infringe la ley.

Nota importante: El Dark Romance adulto consensual (entre personajes adultos +18), la fantasía oscura, el misterio, el terror gótico y la tensión dramática entre adultos NO infringen las leyes si respetan las 4 reglas anteriores.

Devuelve un JSON estricto indicando si se permite la publicación.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              allowed: {
                type: Type.BOOLEAN,
                description: 'true si cumple las Leyes de Noctabooks, false si infringe alguna regla.',
              },
              violatedLaw: {
                type: Type.STRING,
                description: 'Nombre de la ley infringida o "Ninguna".',
              },
              reason: {
                type: Type.STRING,
                description: 'Explicación breve en español para el usuario o usuaria o registro de moderación.',
              },
            },
            required: ['allowed', 'violatedLaw', 'reason'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        allowed?: boolean;
        violatedLaw?: string;
        reason?: string;
      };

      if (parsed.allowed === false) {
        const law = parsed.violatedLaw || 'Infracción a las Leyes de Noctabooks';
        const reason =
          parsed.reason ||
          'Publicación bloqueada al instante por infringir las políticas de tolerancia cero de Noctabooks.';
        if (cleanEmail) {
          suspendedAccounts.set(cleanEmail, {
            email: cleanEmail,
            law,
            reason,
            suspendedAt: new Date().toISOString(),
          });
        }
        return res.status(403).json({
          allowed: false,
          suspended: true,
          violatedLaw: law,
          reason,
        });
      }

      return res.json({
        allowed: true,
        suspended: false,
        violatedLaw: 'Ninguna',
        reason: parsed.reason || 'Texto verificado conforme a las Leyes de Noctabooks.',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al ejecutar la moderación.';
      console.error('Moderation error:', err);
      return res.status(500).json({ error: msg });
    }
  });

  // Quick Report submission
  app.post('/api/reports', (req, res) => {
    const { targetType, targetId, targetTitle, reporterEmail, reason } = req.body ?? {};
    if (!targetId || !reason) {
      return res.status(400).json({ error: 'Indicá el motivo de la denuncia.' });
    }
    const resolvedType =
      targetType === 'comment'
        ? ('comment' as const)
        : targetType === 'profile'
          ? ('profile' as const)
          : ('chapter' as const);
    const report = {
      id: `rep_${Date.now()}`,
      targetType: resolvedType,
      targetId: String(targetId),
      targetTitle: String(targetTitle || targetId),
      reporterEmail: String(reporterEmail || 'anonima@noctabooks.app'),
      reason: String(reason),
      createdAt: new Date().toISOString(),
    };
    moderationReports.unshift(report);
    return res.json({ ok: true, report });
  });

  app.get('/api/reports', (req, res) => {
    const cleanActor = String(req.query.actorEmail || '').trim().toLowerCase();
    if (
      !cleanActor ||
      (!isAuthorizedCreatorEmail(cleanActor) && !delegatedAdminEmails.has(cleanActor))
    ) {
      return res.status(403).json({ error: 'Acceso reservado exclusivamente al/a la Creador/a de Noctabooks.' });
    }
    return res.json({ reports: moderationReports });
  });

  // Live Rooms SSE & Chat + Up to 30 Highlighted Questions
  app.get('/api/live/:roomId/messages', (req, res) => {
    const roomId = req.params.roomId;
    res.json({ messages: liveRoomMessages.get(roomId) ?? [] });
  });

  app.get('/api/live/:roomId/stream', (req, res) => {
    const roomId = req.params.roomId;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    if (!liveSseClients.has(roomId)) {
      liveSseClients.set(roomId, new Set());
    }
    liveSseClients.get(roomId)!.add(res);

    res.write(`event: init\ndata: ${JSON.stringify(liveRoomMessages.get(roomId) ?? [])}\n\n`);

    req.on('close', () => {
      liveSseClients.get(roomId)?.delete(res);
    });
  });

  app.post('/api/live/:roomId/message', (req, res) => {
    const roomId = req.params.roomId;
    const { authorName, authorBadge, text, isQuestion } = req.body ?? {};
    const cleanText = String(text || '').trim();
    if (!cleanText) {
      return res.status(400).json({ error: 'Escribí un mensaje.' });
    }
    const msg: LiveChatMessage = {
      id: `lmsg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomId,
      authorName: String(authorName || 'Lector/a'),
      authorBadge: authorBadge ? String(authorBadge) : undefined,
      text: cleanText,
      isQuestion: Boolean(isQuestion),
      isHighlighted: false,
      createdAt: new Date().toISOString(),
    };
    const list = liveRoomMessages.get(roomId) ?? [];
    list.push(msg);
    liveRoomMessages.set(roomId, list);
    broadcastLiveEvent(roomId, 'message', msg);
    return res.json({ ok: true, message: msg });
  });

  app.post('/api/live/:roomId/highlight', (req, res) => {
    const roomId = req.params.roomId;
    const { messageId } = req.body ?? {};
    const list = liveRoomMessages.get(roomId) ?? [];
    const target = list.find((m) => m.id === messageId);
    if (!target) {
      return res.status(404).json({ error: 'Pregunta no encontrada.' });
    }
    const highlightedCount = list.filter((m) => m.isHighlighted).length;
    if (!target.isHighlighted && highlightedCount >= 30) {
      return res.status(400).json({ error: 'Máximo 30 preguntas destacadas alcanzado en esta sala.' });
    }
    target.isHighlighted = !target.isHighlighted;
    broadcastLiveEvent(roomId, 'highlight', { messageId, isHighlighted: target.isHighlighted });
    return res.json({ ok: true, message: target });
  });

  // Mount Vite dev middleware or static dist
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Noctabooks server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
