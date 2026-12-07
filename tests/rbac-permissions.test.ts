import { describe, it, expect } from 'vitest';
import { Task, TaskNotification } from '@/types/task';
import { User } from '@/types/user';
import {
  CABINET_DEPARTMENTS,
  canUserViewTask,
  canUserCompleteTask,
  canUserEditTask,
  canUserDeleteTask,
  canUserAssignTasks,
  canUserSetTaskAssignee,
  canUserManageRoles,
  normalizeUserRole,
  isValidCabinetDepartment,
  normalizeCabinetDepartment,
  partitionBulkRoleTargets,
  formatRoleLabel,
  filterTasksForUser,
  filterNotificationsForUser,
  buildAdminActionNotification,
} from '@/lib/rbac';

describe('RBAC & Task Visibility Scoping Logic', () => {
  const adminUser: User = {
    id: 'user-admin',
    name: 'Maître Admin',
    email: 'admin@cabinet.fr',
    role: 'admin',
    department: 'Fiscalité',
  };

  const associeUser: User = {
    id: 'user-associe',
    name: 'Marc Associé',
    email: 'marc.associe@cabinet.fr',
    role: 'associe',
    department: 'Juridique',
  };

  const chefMissionUser: User = {
    id: 'user-chef-mission',
    name: 'Claire Chef',
    email: 'claire@cabinet.fr',
    role: 'manager',
    department: 'Fiscalité',
  };

  const stagiaireUser: User = {
    id: 'user-stagiaire',
    name: 'Léo Stagiaire',
    email: 'stagiaire@cabinet.fr',
    role: 'stagiaire',
    department: 'Comptabilité',
  };

  const memberAlice: User = {
    id: 'user-alice',
    name: 'Alice Juriste',
    email: 'alice@cabinet.fr',
    role: 'member',
    department: 'Juridique',
  };

  // User without department / team (as reported by user)
  const memberNoDept: User = {
    id: 'user-bob-no-dept',
    name: 'Bob Collaborateur',
    email: 'bob@cabinet.fr',
    role: 'member',
    department: undefined,
  };

  const sampleTasks: Task[] = [
    // 1. Task created by Admin, assigned to Alice
    {
      id: 'task-admin-to-alice',
      title: 'Audit fiscal holding',
      dueDate: '2026-11-01',
      priority: 'high',
      category: 'fiscalite',
      completed: false,
      creatorId: 'user-admin',
      creatorName: 'Maître Admin',
      assigneeId: 'user-alice',
      assigneeName: 'Alice Juriste',
      reminderMinutesBefore: 15,
      recurrence: 'none',
      tags: [],
      subtasks: [],
      createdAt: '2026-10-01T10:00:00Z',
      updatedAt: '2026-10-01T10:00:00Z',
    },
    // 2. Task created by Bob (no dept), assigned to himself
    {
      id: 'task-bob-personal',
      title: 'Recherche jurisprudence TVA',
      dueDate: '2026-11-05',
      priority: 'medium',
      category: 'fiscalite',
      completed: false,
      creatorId: 'user-bob-no-dept',
      creatorName: 'Bob Collaborateur',
      assigneeId: 'user-bob-no-dept',
      assigneeName: 'Bob Collaborateur',
      reminderMinutesBefore: 30,
      recurrence: 'none',
      tags: [],
      subtasks: [],
      createdAt: '2026-10-02T10:00:00Z',
      updatedAt: '2026-10-02T10:00:00Z',
    },
    // 3. Task created by Admin, assigned to Bob
    {
      id: 'task-admin-to-bob',
      title: 'Dossier constitution SARL',
      dueDate: '2026-11-10',
      priority: 'urgent',
      category: 'societes',
      completed: false,
      creatorId: 'user-admin',
      creatorName: 'Maître Admin',
      assigneeId: 'user-bob-no-dept',
      assigneeName: 'Bob Collaborateur',
      reminderMinutesBefore: 15,
      recurrence: 'none',
      tags: [],
      subtasks: [],
      createdAt: '2026-10-03T10:00:00Z',
      updatedAt: '2026-10-03T10:00:00Z',
    },
    // 4. Confidential task created by Admin, assigned to another lawyer (Charlie)
    {
      id: 'task-admin-confidential',
      title: 'Contentieux commercial confidentiel',
      dueDate: '2026-11-15',
      priority: 'urgent',
      category: 'contentieux',
      completed: false,
      creatorId: 'user-admin',
      creatorName: 'Maître Admin',
      assigneeId: 'user-charlie',
      assigneeName: 'Charlie Avocat',
      reminderMinutesBefore: 0,
      recurrence: 'none',
      tags: [],
      subtasks: [],
      createdAt: '2026-10-04T10:00:00Z',
      updatedAt: '2026-10-04T10:00:00Z',
    },
    // 5. Personal task created by Stagiaire
    {
      id: 'task-stagiaire-personal',
      title: 'Saisie des factures fournisseurs',
      dueDate: '2026-11-18',
      priority: 'low',
      category: 'comptabilite',
      completed: false,
      creatorId: 'user-stagiaire',
      creatorName: 'Léo Stagiaire',
      assigneeId: undefined,
      assigneeName: undefined,
      reminderMinutesBefore: 15,
      recurrence: 'none',
      tags: [],
      subtasks: [],
      createdAt: '2026-10-05T10:00:00Z',
      updatedAt: '2026-10-05T10:00:00Z',
    },
  ];

  describe('1. Visibility & Scoping', () => {
    it('isolates a user without department strictly to their created or assigned tasks', () => {
      const bobVisible = filterTasksForUser(sampleTasks, memberNoDept);
      const bobTaskIds = bobVisible.map((t) => t.id);

      // Bob MUST see his own personal task
      expect(bobTaskIds).toContain('task-bob-personal');
      // Bob MUST see the task assigned to him by admin
      expect(bobTaskIds).toContain('task-admin-to-bob');
      // Bob MUST NOT see task assigned to Alice
      expect(bobTaskIds).not.toContain('task-admin-to-alice');
      // Bob MUST NOT see confidential task assigned to Charlie
      expect(bobTaskIds).not.toContain('task-admin-confidential');
      expect(bobVisible).toHaveLength(2);
    });

    it('gives the administrator full access to all tasks across the company', () => {
      const adminVisible = filterTasksForUser(sampleTasks, adminUser);
      expect(adminVisible).toHaveLength(sampleTasks.length);
      expect(adminVisible.map((t) => t.id)).toEqual(
        expect.arrayContaining([
          'task-admin-to-alice',
          'task-bob-personal',
          'task-admin-to-bob',
          'task-admin-confidential',
          'task-stagiaire-personal',
        ])
      );
    });

    it('allows stagiaire to view, edit, complete, and delete their own personal tasks only', () => {
      const stagiaireVisible = filterTasksForUser(sampleTasks, stagiaireUser);
      expect(stagiaireVisible.map((t) => t.id)).toEqual(['task-stagiaire-personal']);

      const ownTask = sampleTasks.find((t) => t.id === 'task-stagiaire-personal')!;
      const aliceTask = sampleTasks.find((t) => t.id === 'task-admin-to-alice')!;

      expect(canUserViewTask(ownTask, stagiaireUser)).toBe(true);
      expect(canUserEditTask(ownTask, stagiaireUser)).toBe(true);
      expect(canUserCompleteTask(ownTask, stagiaireUser)).toBe(true);
      expect(canUserDeleteTask(ownTask, stagiaireUser)).toBe(true);

      expect(canUserViewTask(aliceTask, stagiaireUser)).toBe(false);
      expect(canUserEditTask(aliceTask, stagiaireUser)).toBe(false);
      expect(canUserCompleteTask(aliceTask, stagiaireUser)).toBe(false);
      expect(canUserDeleteTask(aliceTask, stagiaireUser)).toBe(false);
    });

    it('prevents unauthenticated access', () => {
      const anonymousVisible = filterTasksForUser(sampleTasks, null);
      expect(anonymousVisible).toHaveLength(0);
    });
  });

  describe('2. Completion Permissions', () => {
    it('allows assignee to mark their assigned task as completed', () => {
      const bobTask = sampleTasks.find((t) => t.id === 'task-admin-to-bob')!;
      expect(canUserCompleteTask(bobTask, memberNoDept)).toBe(true);
    });

    it('allows creator to mark their created task as completed', () => {
      const bobPersonalTask = sampleTasks.find((t) => t.id === 'task-bob-personal')!;
      expect(canUserCompleteTask(bobPersonalTask, memberNoDept)).toBe(true);
    });

    it('allows admin to mark ANY task as completed (full power)', () => {
      sampleTasks.forEach((task) => {
        expect(canUserCompleteTask(task, adminUser)).toBe(true);
      });
    });

    it('forbids standard user from marking someone elses task as completed', () => {
      const aliceTask = sampleTasks.find((t) => t.id === 'task-admin-to-alice')!;
      expect(canUserCompleteTask(aliceTask, memberNoDept)).toBe(false);
    });
  });

  describe('3. Deletion Permissions (Critical Security)', () => {
    it('prevents an assignee from deleting a task created by an administrator', () => {
      const adminTaskForBob = sampleTasks.find((t) => t.id === 'task-admin-to-bob')!;
      // Even though Bob is the assignee, he didn't create it and is not admin!
      expect(canUserDeleteTask(adminTaskForBob, memberNoDept)).toBe(false);
    });

    it('allows a creator to delete their own created task', () => {
      const bobPersonalTask = sampleTasks.find((t) => t.id === 'task-bob-personal')!;
      expect(canUserDeleteTask(bobPersonalTask, memberNoDept)).toBe(true);
    });

    it('allows the administrator to delete ANY task (full power)', () => {
      sampleTasks.forEach((task) => {
        expect(canUserDeleteTask(task, adminUser)).toBe(true);
      });
    });

    it('strictly forbids standard users from deleting tasks belonging to others', () => {
      const aliceTask = sampleTasks.find((t) => t.id === 'task-admin-to-alice')!;
      expect(canUserDeleteTask(aliceTask, memberNoDept)).toBe(false);
    });
  });

  describe('4. Admin Action Notifications', () => {
    it('generates a notification when admin updates a task belonging to a user', () => {
      const bobTask = sampleTasks.find((t) => t.id === 'task-admin-to-bob')!;
      const notif = buildAdminActionNotification(
        'admin_update',
        bobTask,
        adminUser,
        memberNoDept.id,
        "L'administrateur a reporté votre échéance au 2026-11-20."
      );

      expect(notif.targetUserId).toBe(memberNoDept.id);
      expect(notif.actionBy).toBe(adminUser.id);
      expect(notif.type).toBe('admin_update');
      expect(notif.message).toContain("L'administrateur a reporté votre échéance");
    });

    it('generates a completion notification when admin validates a user task', () => {
      const bobTask = sampleTasks.find((t) => t.id === 'task-admin-to-bob')!;
      const notif = buildAdminActionNotification(
        'admin_completed',
        bobTask,
        adminUser,
        memberNoDept.id
      );

      expect(notif.type).toBe('admin_completed');
      expect(notif.message).toContain('Maître Admin a marqué votre tâche « Dossier constitution SARL » comme terminée');
    });

    it('generates a deletion notification when admin deletes a user task', () => {
      const bobPersonalTask = sampleTasks.find((t) => t.id === 'task-bob-personal')!;
      const notif = buildAdminActionNotification(
        'admin_delete',
        bobPersonalTask,
        adminUser,
        memberNoDept.id
      );

      expect(notif.type).toBe('admin_delete');
      expect(notif.message).toContain('Maître Admin a supprimé la tâche « Recherche jurisprudence TVA »');
    });

    it('filters notifications so that users only see notifications targeted to them or their visible tasks', () => {
      const notifications: TaskNotification[] = [
        {
          id: 'n-1',
          taskId: 'task-admin-to-bob',
          taskTitle: 'Dossier constitution SARL',
          dueDate: '2026-11-10',
          triggerTime: '2026-10-21T10:00:00Z',
          read: false,
          type: 'admin_update',
          targetUserId: 'user-bob-no-dept',
          message: 'Admin updated your task',
        },
        {
          id: 'n-2',
          taskId: 'task-admin-to-alice',
          taskTitle: 'Audit fiscal holding',
          dueDate: '2026-11-01',
          triggerTime: '2026-10-21T10:00:00Z',
          read: false,
          type: 'admin_update',
          targetUserId: 'user-alice',
          message: 'Admin updated Alice task',
        },
      ];

      const visibleTaskIdsForBob = new Set(['task-admin-to-bob', 'task-bob-personal']);
      const bobNotifications = filterNotificationsForUser(notifications, memberNoDept, visibleTaskIdsForBob);

      expect(bobNotifications).toHaveLength(1);
      expect(bobNotifications[0].id).toBe('n-1');
      expect(bobNotifications[0].targetUserId).toBe('user-bob-no-dept');
    });
  });

  describe('Rate Limiter (SEC-08)', () => {
    it('allows requests within threshold and blocks requests exceeding limit', async () => {
      const { checkRateLimit } = await import('@/lib/rate-limit');
      const testKey = `test-user-${Date.now()}`;

      // Max 3 requests in window
      const res1 = checkRateLimit(testKey, { windowMs: 10000, max: 3 });
      expect(res1.success).toBe(true);
      expect(res1.remaining).toBe(2);

      const res2 = checkRateLimit(testKey, { windowMs: 10000, max: 3 });
      expect(res2.success).toBe(true);
      expect(res2.remaining).toBe(1);

      const res3 = checkRateLimit(testKey, { windowMs: 10000, max: 3 });
      expect(res3.success).toBe(true);
      expect(res3.remaining).toBe(0);

      // 4th request must be blocked
      const res4 = checkRateLimit(testKey, { windowMs: 10000, max: 3 });
      expect(res4.success).toBe(false);
      expect(res4.remaining).toBe(0);
      expect(res4.resetMs).toBeGreaterThan(0);
    });
  });

  describe('5. Task Assignment Permissions, Role Attribution & Departments', () => {
    it('allows only admin, associe, and manager (Employé et CM) to assign tasks', () => {
      expect(canUserAssignTasks(adminUser)).toBe(true);
      expect(canUserAssignTasks(associeUser)).toBe(true);
      expect(canUserAssignTasks(chefMissionUser)).toBe(true);
      expect(canUserAssignTasks(memberAlice)).toBe(false);
      expect(canUserAssignTasks(memberNoDept)).toBe(false);
      expect(canUserAssignTasks(stagiaireUser)).toBe(false);
      expect(canUserAssignTasks(null)).toBe(false);
    });

    it('restricts role and department attribution exclusively to admin', () => {
      expect(canUserManageRoles(adminUser)).toBe(true);
      expect(canUserManageRoles(associeUser)).toBe(false);
      expect(canUserManageRoles(chefMissionUser)).toBe(false);
      expect(canUserManageRoles(memberAlice)).toBe(false);
      expect(canUserManageRoles(stagiaireUser)).toBe(false);
      expect(canUserManageRoles(null)).toBe(false);
    });

    it('permits admin, associe, and Employé et CM to assign, reassign, and unassign any task', () => {
      expect(
        canUserSetTaskAssignee({
          user: adminUser,
          nextAssigneeId: 'user-alice',
          previousAssigneeId: null,
        })
      ).toBe(true);
      expect(
        canUserSetTaskAssignee({
          user: associeUser,
          nextAssigneeId: 'user-stagiaire',
          previousAssigneeId: null,
        })
      ).toBe(true);
      expect(
        canUserSetTaskAssignee({
          user: chefMissionUser,
          nextAssigneeId: 'user-bob-no-dept',
          previousAssigneeId: 'user-alice',
        })
      ).toBe(true);
      expect(
        canUserSetTaskAssignee({
          user: chefMissionUser,
          nextAssigneeId: null,
          previousAssigneeId: 'user-alice',
        })
      ).toBe(true);
    });

    it('forbids Employé and Stagiaire from assigning a new task or changing/clearing an existing assignee', () => {
      // Creating a personal unassigned task is allowed for both Employé and Stagiaire
      expect(
        canUserSetTaskAssignee({
          user: memberAlice,
          nextAssigneeId: '',
          previousAssigneeId: null,
        })
      ).toBe(true);
      expect(
        canUserSetTaskAssignee({
          user: stagiaireUser,
          nextAssigneeId: undefined,
          previousAssigneeId: null,
        })
      ).toBe(true);

      // Creating a task assigned to someone else or self-assigning is forbidden
      expect(
        canUserSetTaskAssignee({
          user: memberAlice,
          nextAssigneeId: 'user-bob-no-dept',
          previousAssigneeId: null,
        })
      ).toBe(false);
      expect(
        canUserSetTaskAssignee({
          user: memberAlice,
          nextAssigneeId: memberAlice.id,
          previousAssigneeId: null,
        })
      ).toBe(false);
      expect(
        canUserSetTaskAssignee({
          user: stagiaireUser,
          nextAssigneeId: 'user-alice',
          previousAssigneeId: null,
        })
      ).toBe(false);
      expect(
        canUserSetTaskAssignee({
          user: stagiaireUser,
          nextAssigneeId: stagiaireUser.id,
          previousAssigneeId: null,
        })
      ).toBe(false);

      // Updating an already-assigned task without modifying assigneeId remains allowed
      expect(
        canUserSetTaskAssignee({
          user: memberAlice,
          nextAssigneeId: memberAlice.id,
          previousAssigneeId: memberAlice.id,
        })
      ).toBe(true);
      expect(
        canUserSetTaskAssignee({
          user: stagiaireUser,
          nextAssigneeId: stagiaireUser.id,
          previousAssigneeId: stagiaireUser.id,
        })
      ).toBe(true);

      // Reassigning or unassigning an existing task is forbidden for Employé & Stagiaire
      expect(
        canUserSetTaskAssignee({
          user: memberAlice,
          nextAssigneeId: 'user-bob-no-dept',
          previousAssigneeId: memberAlice.id,
        })
      ).toBe(false);
      expect(
        canUserSetTaskAssignee({
          user: memberAlice,
          nextAssigneeId: null,
          previousAssigneeId: memberAlice.id,
        })
      ).toBe(false);
      expect(
        canUserSetTaskAssignee({
          user: stagiaireUser,
          nextAssigneeId: null,
          previousAssigneeId: stagiaireUser.id,
        })
      ).toBe(false);
    });

    it('normalizes legacy guest roles to stagiaire and defaults unknown values to member (Employé)', () => {
      expect(normalizeUserRole('admin')).toBe('admin');
      expect(normalizeUserRole('associe')).toBe('associe');
      expect(normalizeUserRole('manager')).toBe('manager');
      expect(normalizeUserRole('member')).toBe('member');
      expect(normalizeUserRole('stagiaire')).toBe('stagiaire');
      expect(normalizeUserRole('guest')).toBe('stagiaire');
      expect(normalizeUserRole('unknown')).toBe('member');
      expect(normalizeUserRole(undefined)).toBe('member');
    });

    it('validates and normalizes strictly the 4 official cabinet departments', () => {
      expect(CABINET_DEPARTMENTS).toEqual([
        'Fiscalité',
        'Comptabilité',
        'Juridique',
        'Recherche & Innovation',
      ]);
      expect(isValidCabinetDepartment('Fiscalité')).toBe(true);
      expect(isValidCabinetDepartment('Comptabilité')).toBe(true);
      expect(isValidCabinetDepartment('Juridique')).toBe(true);
      expect(isValidCabinetDepartment('Recherche & Innovation')).toBe(true);
      expect(isValidCabinetDepartment('Direction')).toBe(false);

      expect(normalizeCabinetDepartment('fiscalité')).toBe('Fiscalité');
      expect(normalizeCabinetDepartment('  Comptabilité  ')).toBe('Comptabilité');
      expect(normalizeCabinetDepartment('juridique')).toBe('Juridique');
      expect(normalizeCabinetDepartment('recherche & innovation')).toBe('Recherche & Innovation');
      expect(normalizeCabinetDepartment('Direction Générale')).toBeUndefined();
    });

    it('formats technical role keys into French business labels', () => {
      expect(formatRoleLabel('admin')).toBe('Administrateur');
      expect(formatRoleLabel('associe')).toBe('Associé');
      expect(formatRoleLabel('manager')).toBe('Employé et CM');
      expect(formatRoleLabel('member')).toBe('Employé');
      expect(formatRoleLabel('stagiaire')).toBe('Stagiaire');
      expect(formatRoleLabel('guest')).toBe('Stagiaire');
    });

    it('partitions bulk role targets while automatically protecting the active admin account', () => {
      const result = partitionBulkRoleTargets(
        ['user-alice', 'user-admin', 'user-alice', '  ', 'user-stagiaire'],
        'user-admin'
      );
      expect(result.targetIds).toEqual(['user-alice', 'user-stagiaire']);
      expect(result.excludedSelf).toBe(true);

      const onlySelf = partitionBulkRoleTargets(['user-admin'], 'user-admin');
      expect(onlySelf.targetIds).toEqual([]);
      expect(onlySelf.excludedSelf).toBe(true);
    });
  });
});

