import { betterAuth } from 'better-auth';
import { bearer } from 'better-auth/plugins';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { getDrizzleDb, isDatabaseConfigured } from '@/lib/db/pg';
import * as schema from '@/src/db/schema';
import fs from 'fs';
import path from 'path';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
} from '@/lib/auth-password-policy';
import { normalizeCabinetDepartment, normalizeUserRole } from '@/lib/rbac';

const DB_FILE = path.join(process.cwd(), 'data', 'auth_fallback.json');

function readDb() {
  try {
    const dir = path.dirname(DB_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(DB_FILE)) {
      const initial = { user: [], session: [], account: [], verification: [] };
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2));
      return initial;
    }
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
  } catch {
    return { user: [], session: [], account: [], verification: [] };
  }
}

function writeDb(data: any) {
  try {
    const dir = path.dirname(DB_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Failed to write fallback auth db:', err);
  }
}

function matchWhereClause(item: any, where?: any[]): boolean {
  if (!where || where.length === 0) return true;
  return where.every((w: any) => {
    const val = item?.[w.field];
    if (w.operator === 'eq' || !w.operator) return val === w.value;
    if (w.operator === 'ne') return val !== w.value;
    if (w.operator === 'in' && Array.isArray(w.value)) return w.value.includes(val);
    return false;
  });
}

function jsonFileAdapter() {
  return {
    id: 'json-file-adapter',
    create: async ({ model, data }: any) => {
      const db = readDb();
      if (!db[model]) db[model] = [];
      const record = { ...data };
      db[model].push(record);
      writeDb(db);
      return record;
    },
    findOne: async ({ model, where }: any) => {
      const db = readDb();
      const records = db[model] || [];
      return records.find((item: any) => matchWhereClause(item, where)) || null;
    },
    findMany: async ({ model, where }: any) => {
      const db = readDb();
      const records = db[model] || [];
      return records.filter((item: any) => matchWhereClause(item, where));
    },
    update: async ({ model, where, update }: any) => {
      const db = readDb();
      const records = db[model] || [];
      const index = records.findIndex((item: any) => matchWhereClause(item, where));
      if (index === -1) return null;
      records[index] = { ...records[index], ...update };
      writeDb(db);
      return records[index];
    },
    updateMany: async ({ model, where, update }: any) => {
      const db = readDb();
      const records = db[model] || [];
      let count = 0;
      db[model] = records.map((item: any) => {
        if (matchWhereClause(item, where)) {
          count += 1;
          return { ...item, ...update };
        }
        return item;
      });
      writeDb(db);
      return count;
    },
    delete: async ({ model, where }: any) => {
      const db = readDb();
      const records = db[model] || [];
      db[model] = records.filter((item: any) => !matchWhereClause(item, where));
      writeDb(db);
      return true;
    },
    deleteMany: async ({ model, where }: any) => {
      const db = readDb();
      const records = db[model] || [];
      const remaining = records.filter((item: any) => !matchWhereClause(item, where));
      const deletedCount = records.length - remaining.length;
      db[model] = remaining;
      writeDb(db);
      return deletedCount;
    },
  };
}

export function readFallbackUsers() {
  const db = readDb();
  const records = Array.isArray(db.user) ? db.user : [];
  return records.map((u: any) => ({
    id: String(u.id),
    name: String(u.name || ''),
    email: String(u.email || ''),
    role: normalizeUserRole(u.role),
    department: normalizeCabinetDepartment(u.department) || u.department || undefined,
    pole: u.pole || undefined,
    grade: u.grade || undefined,
    status: u.status || 'active',
    avatarUrl: u.image || undefined,
    createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : new Date().toISOString(),
  }));
}

export function createFallbackUser(userRecord: {
  id: string;
  name: string;
  email: string;
  role: string;
  department?: string;
  pole?: string;
  grade?: string;
  status?: string;
}) {
  const db = readDb();
  if (!Array.isArray(db.user)) db.user = [];
  const nowIso = new Date().toISOString();
  db.user.push({
    ...userRecord,
    emailVerified: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  });
  writeDb(db);
}

export function updateFallbackUser(
  userId: string,
  updates: Record<string, unknown>
): boolean {
  const db = readDb();
  if (!Array.isArray(db.user)) return false;
  const idx = db.user.findIndex((u: any) => u?.id === userId);
  if (idx === -1) return false;
  db.user[idx] = {
    ...db.user[idx],
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  writeDb(db);
  return true;
}

export function bulkUpdateFallbackUsersRole(
  userIds: string[],
  newRole: string
): number {
  const db = readDb();
  if (!Array.isArray(db.user) || userIds.length === 0) return 0;
  const targetSet = new Set(userIds);
  const nowIso = new Date().toISOString();
  let updatedCount = 0;

  db.user = db.user.map((u: any) => {
    if (u?.id && targetSet.has(u.id)) {
      updatedCount += 1;
      return {
        ...u,
        role: newRole,
        updatedAt: nowIso,
      };
    }
    return u;
  });

  if (updatedCount > 0) {
    writeDb(db);
  }
  return updatedCount;
}

export function deleteFallbackUser(userId: string): boolean {
  const db = readDb();
  if (!Array.isArray(db.user)) return false;
  const before = db.user.length;
  db.user = db.user.filter((u: any) => u?.id !== userId);
  if (db.user.length !== before) {
    writeDb(db);
    return true;
  }
  return false;
}

export function adminResetFallbackUserPassword(
  userId: string,
  hashedPassword: string,
  revokeSessions: boolean
): { found: boolean } {
  const db = readDb();
  if (!Array.isArray(db.user)) return { found: false };

  const targetUser = db.user.find((u: any) => u?.id === userId);
  if (!targetUser) return { found: false };

  if (!Array.isArray(db.account)) db.account = [];
  const nowIso = new Date().toISOString();
  const accountIdx = db.account.findIndex(
    (a: any) => a?.userId === userId && a?.providerId === 'credential'
  );

  if (accountIdx >= 0) {
    db.account[accountIdx] = {
      ...db.account[accountIdx],
      password: hashedPassword,
      updatedAt: nowIso,
    };
  } else {
    db.account.push({
      id: `acc_${randomUUID()}`,
      accountId: userId,
      providerId: 'credential',
      userId,
      password: hashedPassword,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  if (revokeSessions && Array.isArray(db.session)) {
    db.session = db.session.filter((s: any) => s?.userId !== userId);
  }

  writeDb(db);
  return { found: true };
}

function getAuthDatabase() {
  const db = getDrizzleDb();
  if (!db || !isDatabaseConfigured()) {
    console.log('Notice: DATABASE_URL not configured. Using robust fallback JSON authentication adapter.');
    return jsonFileAdapter();
  }
  return drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  });
}

function sanitizeAuthUrl(rawUrl?: string | null): string {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return 'http://localhost:3000';
  }
  let url = rawUrl.trim();
  if (!url) {
    return 'http://localhost:3000';
  }

  if (url.startsWith('localhost://')) {
    url = url.replace(/^localhost:\/\//, 'http://localhost:');
  } else if (url.startsWith('localhost:')) {
    url = 'http://' + url;
  } else if (url.startsWith('127.0.0.1://')) {
    url = url.replace(/^127\.0\.0\.1:\/\//, 'http://127.0.0.1:');
  } else if (url.startsWith('127.0.0.1:')) {
    url = 'http://' + url;
  } else if (!/^https?:\/\//i.test(url)) {
    url = (url.includes('.run.app') || url.includes('.vercel.app') || url.includes('.trycloudflare.com'))
      ? `https://${url}`
      : `http://${url}`;
  }

  url = url.replace(/\/+$/, '');

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return 'http://localhost:3000';
    }
    return parsed.origin;
  } catch {
    return 'http://localhost:3000';
  }
}

if (typeof process !== 'undefined' && process.env) {
  if (process.env.BETTER_AUTH_URL) {
    process.env.BETTER_AUTH_URL = sanitizeAuthUrl(process.env.BETTER_AUTH_URL);
  }
  if (process.env.APP_URL) {
    process.env.APP_URL = sanitizeAuthUrl(process.env.APP_URL);
  }
}

const safeBaseURL = sanitizeAuthUrl(
  process.env.APP_URL || process.env.BETTER_AUTH_URL || 'http://localhost:3000'
);

export const auth = betterAuth({
  database: getAuthDatabase(),
  plugins: [bearer()],
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    autoSignIn: true,
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        defaultValue: 'member',
        input: false,
      },
      department: {
        type: 'string',
        required: false,
      },
      status: {
        type: 'string',
        defaultValue: 'active',
      },
      pole: {
        type: 'string',
        required: false,
      },
      grade: {
        type: 'string',
        required: false,
      },
    },
  },
  secret: (() => {
    if (process.env.BETTER_AUTH_SECRET && process.env.BETTER_AUTH_SECRET.trim().length >= 16) {
      return process.env.BETTER_AUTH_SECRET;
    }
    const isProductionRuntime =
      process.env.NODE_ENV === 'production' &&
      process.env.NEXT_PHASE !== 'phase-production-build';
    if (isProductionRuntime) {
      throw new Error(
        'SÉCURITÉ CRITIQUE (SEC-03) : BETTER_AUTH_SECRET doit être défini en production (minimum 16 caractères).'
      );
    }
    const g = globalThis as typeof globalThis & { __ephemeralAuthSecret?: string };
    if (!g.__ephemeralAuthSecret) {
      g.__ephemeralAuthSecret = randomBytes(32).toString('hex');
    }
    return g.__ephemeralAuthSecret;
  })(),
  baseURL: safeBaseURL,
  trustedOrigins: [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://*.run.app',
    'https://*.google.com',
    'https://*.aistudio.google.com',
    'https://ai.studio',
    'https://*.europe-west2.run.app',
    'https://*.europe-west1.run.app',
    'https://*.us-central1.run.app',
  ],
  advanced: {
    useSecureCookies:
      process.env.NODE_ENV === 'production' ||
      safeBaseURL.startsWith('https:') ||
      !!process.env.RENDER ||
      !!process.env.VERCEL,
    trustedProxyHeaders: true,
    defaultCookieAttributes: {
      sameSite: 'none',
      secure: true,
      partitioned: true,
      httpOnly: true,
    },
  },
});
