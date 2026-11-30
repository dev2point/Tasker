import { NextRequest, NextResponse } from 'next/server';
import { randomInt, randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';
import { getAuthenticatedUser } from '@/lib/auth-server';
import { adminResetFallbackUserPassword } from '@/lib/auth';
import { getDrizzleDb, isDatabaseConfigured, ensureDatabaseTables } from '@/lib/db/pg';
import { account as accountTable, session as sessionTable, user as userTable } from '@/src/db/schema';
import { evaluatePasswordPolicy } from '@/lib/auth-password-policy';

export const dynamic = 'force-dynamic';

const UPPERCASE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE_CHARS = 'abcdefghijkmnopqrstuvwxyz';
const DIGIT_CHARS = '23456789';
const SYMBOL_CHARS = '!@#$%&*?-_';
const ALL_CHARS = UPPERCASE_CHARS + LOWERCASE_CHARS + DIGIT_CHARS + SYMBOL_CHARS;

function generateTemporaryPassword(length = 16): string {
  const chars: string[] = [
    UPPERCASE_CHARS[randomInt(UPPERCASE_CHARS.length)],
    LOWERCASE_CHARS[randomInt(LOWERCASE_CHARS.length)],
    DIGIT_CHARS[randomInt(DIGIT_CHARS.length)],
    SYMBOL_CHARS[randomInt(SYMBOL_CHARS.length)],
  ];
  for (let i = chars.length; i < length; i += 1) {
    chars.push(ALL_CHARS[randomInt(ALL_CHARS.length)]);
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

function isSameOriginOrBearer(req: NextRequest): boolean {
  const authHeader = req.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return true;
  }
  const origin = req.headers.get('origin');
  if (!origin) return true;
  const expectedHost = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').trim();
  if (!expectedHost) return false;
  try {
    const originHost = new URL(origin).host;
    return originHost === expectedHost;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!isSameOriginOrBearer(req)) {
    return NextResponse.json(
      { error: 'Origine de requête non autorisée.' },
      { status: 403 }
    );
  }

  const authSessionUser = await getAuthenticatedUser(req);
  if (!authSessionUser) {
    return NextResponse.json(
      { error: 'Non autorisé. Veuillez vous authentifier.' },
      { status: 401 }
    );
  }

  if (authSessionUser.role !== 'admin') {
    return NextResponse.json(
      { error: 'Accès interdit. Seul un administrateur peut réinitialiser le mot de passe d’un collaborateur.' },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: 'Corps de requête JSON invalide.' },
      { status: 400 }
    );
  }

  const rawUserId = body.userId;
  if (typeof rawUserId !== 'string' || !rawUserId.trim() || rawUserId.trim().length > 128) {
    return NextResponse.json(
      { error: 'Identifiant utilisateur invalide.' },
      { status: 400 }
    );
  }
  const targetUserId = rawUserId.trim();

  const rawMode = body.mode === 'manual' ? 'manual' : 'generate';
  const rawNewPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  let passwordToSet: string;
  let generated = false;

  if (rawMode === 'manual') {
    const evaluation = evaluatePasswordPolicy(rawNewPassword);
    if (!evaluation.isValidForSignUp) {
      return NextResponse.json(
        { error: evaluation.blockingError || 'Le mot de passe ne respecte pas la politique de sécurité.' },
        { status: 400 }
      );
    }
    passwordToSet = rawNewPassword;
  } else {
    passwordToSet = generateTemporaryPassword(16);
    generated = true;
  }

  try {
    const hashedPassword = await hashPassword(passwordToSet);
    const revokeOtherSessions = targetUserId !== authSessionUser.id;
    const db = getDrizzleDb();

    if (db && isDatabaseConfigured()) {
      await ensureDatabaseTables();

      const existingUsers = await db
        .select({ id: userTable.id })
        .from(userTable)
        .where(eq(userTable.id, targetUserId))
        .limit(1);

      if (existingUsers.length === 0) {
        return NextResponse.json(
          { error: 'Collaborateur introuvable.' },
          { status: 404 }
        );
      }

      const existingAccounts = await db
        .select({ id: accountTable.id })
        .from(accountTable)
        .where(
          and(
            eq(accountTable.userId, targetUserId),
            eq(accountTable.providerId, 'credential')
          )
        )
        .limit(1);

      if (existingAccounts.length > 0) {
        await db
          .update(accountTable)
          .set({
            password: hashedPassword,
            updatedAt: new Date(),
          })
          .where(eq(accountTable.id, existingAccounts[0].id));
      } else {
        await db.insert(accountTable).values({
          id: `acc_${randomUUID()}`,
          accountId: targetUserId,
          providerId: 'credential',
          userId: targetUserId,
          password: hashedPassword,
        });
      }

      if (revokeOtherSessions) {
        await db.delete(sessionTable).where(eq(sessionTable.userId, targetUserId));
      }
    } else {
      const result = adminResetFallbackUserPassword(
        targetUserId,
        hashedPassword,
        revokeOtherSessions
      );
      if (!result.found) {
        return NextResponse.json(
          { error: 'Collaborateur introuvable dans l’annuaire local.' },
          { status: 404 }
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        userId: targetUserId,
        sessionsRevoked: revokeOtherSessions,
        ...(generated ? { temporaryPassword: passwordToSet } : {}),
      },
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    console.error('Admin password reset error:', error instanceof Error ? error.message : 'Unknown error');
    return NextResponse.json(
      { error: 'Impossible de réinitialiser le mot de passe pour le moment.' },
      { status: 500 }
    );
  }
}
