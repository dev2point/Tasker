import { NextRequest, NextResponse } from 'next/server';
import { getDrizzleDb, isDatabaseConfigured, ensureDatabaseTables } from '@/lib/db/pg';
import { user as userTable } from '@/src/db/schema';
import { eq, inArray } from 'drizzle-orm';
import { User, UserRole } from '@/types/user';
import { getAuthenticatedUser } from '@/lib/auth-server';
import {
  bulkUpdateFallbackUsersRole,
  createFallbackUser,
  deleteFallbackUser,
  readFallbackUsers,
  updateFallbackUser,
} from '@/lib/auth';
import {
  ALLOWED_USER_ROLES,
  CABINET_DEPARTMENTS,
  canUserManageRoles,
  normalizeCabinetDepartment,
  normalizeUserRole,
  partitionBulkRoleTargets,
} from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authSessionUser = await getAuthenticatedUser(req);
  if (!authSessionUser) {
    return NextResponse.json(
      { error: 'Non autorisé. Veuillez vous authentifier pour consulter les utilisateurs.' },
      { status: 401 }
    );
  }

  const db = getDrizzleDb();

  if (!db || !isDatabaseConfigured()) {
    return NextResponse.json({
      source: 'local_fallback',
      users: readFallbackUsers(),
    });
  }

  try {
    await ensureDatabaseTables();
    const dbUsers = await db.select().from(userTable);

    const formatted: User[] = dbUsers.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: normalizeUserRole(u.role),
      department: normalizeCabinetDepartment(u.department) || u.department || undefined,
      pole: u.pole || undefined,
      grade: u.grade || undefined,
      status: (u.status as 'active' | 'away' | 'offline') || 'active',
      avatarUrl: u.image || undefined,
      createdAt: u.createdAt.toISOString(),
    }));

    return NextResponse.json({
      source: 'postgresql_supabase',
      users: formatted,
    });
  } catch (error) {
    console.warn('Error querying users from PostgreSQL:', error);
    return NextResponse.json({
      source: 'error',
      users: [],
      error: error instanceof Error ? error.message : 'Database error',
    });
  }
}

export async function POST(req: NextRequest) {
  const authSessionUser = await getAuthenticatedUser(req);
  if (!authSessionUser) {
    return NextResponse.json(
      { error: 'Non autorisé. Veuillez vous authentifier.' },
      { status: 401 }
    );
  }

  if (!canUserManageRoles(authSessionUser)) {
    return NextResponse.json(
      { error: 'Accès interdit. Seul un administrateur peut créer des utilisateurs et attribuer des rôles.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const { name, email, role, department, pole, grade } = body;

    if (!name || !email) {
      return NextResponse.json(
        { error: 'Nom et adresse email obligatoires' },
        { status: 400 }
      );
    }

    if (role !== undefined && !ALLOWED_USER_ROLES.includes(role)) {
      return NextResponse.json(
        { error: 'Rôle invalide spécifié.' },
        { status: 400 }
      );
    }

    let validatedDepartment: string = 'Fiscalité';
    if (typeof department === 'string' && department.trim()) {
      const normalizedDept = normalizeCabinetDepartment(department);
      if (!normalizedDept) {
        return NextResponse.json(
          {
            error: `Département invalide. Pôles autorisés : ${CABINET_DEPARTMENTS.join(', ')}.`,
          },
          { status: 400 }
        );
      }
      validatedDepartment = normalizedDept;
    }

    const validatedRole: UserRole = role ? normalizeUserRole(role) : 'member';

    const newUser: User = {
      id: `usr_${Date.now()}`,
      name: String(name).trim(),
      email: String(email).trim(),
      role: validatedRole,
      department: validatedDepartment,
      pole: pole || undefined,
      grade: grade || undefined,
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    const db = getDrizzleDb();
    if (db && isDatabaseConfigured()) {
      await ensureDatabaseTables();
      await db.insert(userTable).values({
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        department: newUser.department,
        pole: newUser.pole,
        grade: newUser.grade,
        status: newUser.status,
      });
    } else {
      createFallbackUser({
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        department: newUser.department,
        pole: newUser.pole,
        grade: newUser.grade,
        status: newUser.status,
      });
    }

    return NextResponse.json({ success: true, user: newUser });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erreur serveur' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  const authSessionUser = await getAuthenticatedUser(req);
  if (!authSessionUser) {
    return NextResponse.json(
      { error: 'Non autorisé. Veuillez vous authentifier.' },
      { status: 401 }
    );
  }

  if (!canUserManageRoles(authSessionUser)) {
    return NextResponse.json(
      { error: 'Accès interdit. Seul un administrateur peut attribuer ou modifier les rôles et départements.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const { id, role, department, pole, grade, status, name } = body;

    if (!id) {
      return NextResponse.json({ error: 'ID utilisateur requis' }, { status: 400 });
    }

    if (role !== undefined && !ALLOWED_USER_ROLES.includes(role)) {
      return NextResponse.json({ error: 'Rôle invalide spécifié.' }, { status: 400 });
    }

    if (id === authSessionUser.id && role && role !== 'admin') {
      return NextResponse.json(
        { error: "Vous ne pouvez pas retirer vos propres droits d'administrateur." },
        { status: 400 }
      );
    }

    let validatedDepartment: string | null | undefined = undefined;
    if (department !== undefined) {
      if (department === null || String(department).trim() === '') {
        validatedDepartment = null;
      } else {
        const normalizedDept = normalizeCabinetDepartment(String(department));
        if (!normalizedDept) {
          return NextResponse.json(
            {
              error: `Département invalide. Pôles autorisés : ${CABINET_DEPARTMENTS.join(', ')}.`,
            },
            { status: 400 }
          );
        }
        validatedDepartment = normalizedDept;
      }
    }

    const db = getDrizzleDb();
    if (db && isDatabaseConfigured()) {
      await ensureDatabaseTables();
      const updateData: Record<string, unknown> = { updatedAt: new Date() };
      if (role) updateData.role = role;
      if (validatedDepartment !== undefined) updateData.department = validatedDepartment;
      if (pole !== undefined) updateData.pole = pole;
      if (grade !== undefined) updateData.grade = grade;
      if (status) updateData.status = status;
      if (name) updateData.name = name;

      await db.update(userTable).set(updateData).where(eq(userTable.id, id));
    } else {
      const updateData: Record<string, unknown> = {};
      if (role) updateData.role = role;
      if (validatedDepartment !== undefined) updateData.department = validatedDepartment;
      if (pole !== undefined) updateData.pole = pole;
      if (grade !== undefined) updateData.grade = grade;
      if (status) updateData.status = status;
      if (name) updateData.name = name;
      updateFallbackUser(String(id), updateData);
    }

    return NextResponse.json({
      success: true,
      updated: {
        id,
        role,
        department: validatedDepartment,
        pole,
        grade,
        status,
        name,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erreur serveur' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const authSessionUser = await getAuthenticatedUser(req);
  if (!authSessionUser) {
    return NextResponse.json(
      { error: 'Non autorisé. Veuillez vous authentifier.' },
      { status: 401 }
    );
  }

  if (!canUserManageRoles(authSessionUser)) {
    return NextResponse.json(
      { error: 'Accès interdit. Seul un administrateur peut attribuer des rôles en masse.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const { ids, role } = body ?? {};

    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: 'Veuillez sélectionner au moins un utilisateur.' },
        { status: 400 }
      );
    }

    if (ids.length > 500) {
      return NextResponse.json(
        { error: 'Nombre maximal de comptes par opération dépassé (500).' },
        { status: 400 }
      );
    }

    if (!role || !ALLOWED_USER_ROLES.includes(role)) {
      return NextResponse.json({ error: 'Rôle invalide spécifié.' }, { status: 400 });
    }

    const { targetIds, excludedSelf } = partitionBulkRoleTargets(ids, authSessionUser.id);
    if (targetIds.length === 0) {
      return NextResponse.json(
        {
          error: excludedSelf
            ? 'Votre compte administrateur actif est automatiquement protégé. Sélectionnez d’autres collaborateurs.'
            : 'Aucun identifiant utilisateur valide fourni.',
        },
        { status: 400 }
      );
    }

    const db = getDrizzleDb();
    let updatedCount = 0;

    if (db && isDatabaseConfigured()) {
      await ensureDatabaseTables();
      const updatedRows = await db
        .update(userTable)
        .set({ role, updatedAt: new Date() })
        .where(inArray(userTable.id, targetIds))
        .returning({ id: userTable.id });
      updatedCount = updatedRows.length;
    } else {
      updatedCount = bulkUpdateFallbackUsersRole(targetIds, role);
    }

    return NextResponse.json({
      success: true,
      role,
      updatedCount,
      updatedIds: targetIds,
      excludedSelf,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erreur serveur' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const authSessionUser = await getAuthenticatedUser(req);
  if (!authSessionUser) {
    return NextResponse.json(
      { error: 'Non autorisé. Veuillez vous authentifier.' },
      { status: 401 }
    );
  }

  if (!canUserManageRoles(authSessionUser)) {
    return NextResponse.json(
      { error: 'Accès interdit. Seul un administrateur peut supprimer des utilisateurs.' },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID utilisateur requis' }, { status: 400 });
    }

    if (id === authSessionUser.id) {
      return NextResponse.json(
        { error: 'Votre compte administrateur actif ne peut pas être supprimé.' },
        { status: 400 }
      );
    }

    const db = getDrizzleDb();
    if (db && isDatabaseConfigured()) {
      await ensureDatabaseTables();
      await db.delete(userTable).where(eq(userTable.id, id));
    } else {
      deleteFallbackUser(id);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erreur serveur' },
      { status: 500 }
    );
  }
}
