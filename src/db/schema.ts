import {
  pgTable,
  pgEnum,
  varchar,
  text,
  timestamp,
  boolean,
  integer,
  jsonb,
  pgPolicy,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';

// PostgreSQL Enum for User Roles (provides strict validation & native dropdowns in Supabase Studio)
export const userRoleEnum = pgEnum('user_role', ['admin', 'associe', 'manager', 'member', 'stagiaire']);

// 1. Unified User Table (Better Auth & Core Domain Model)
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  role: userRoleEnum('role').notNull().default('member'),
  department: text('department'),
  pole: text('pole'),
  grade: text('grade'),
  status: text('status').default('active'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, () => [
  pgPolicy('user_select_policy', {
    for: 'select',
    to: 'public',
    using: sql`true`,
  }),
  pgPolicy('user_insert_policy', {
    for: 'insert',
    to: 'public',
    withCheck: sql`true`,
  }),
  pgPolicy('user_update_policy', {
    for: 'update',
    to: 'public',
    using: sql`true`,
    withCheck: sql`true`,
  }),
  pgPolicy('user_delete_policy', {
    for: 'delete',
    to: 'public',
    using: sql`true`,
  }),
]).enableRLS();

// Export users as alias of user for seamless backward-compatibility across codebase
export const users = user;

// 2. Workspaces / Organizations Table (with RLS policies)
export const workspaces = pgTable('workspaces', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  ownerId: varchar('owner_id', { length: 64 }).references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, () => [
  pgPolicy('workspaces_select_policy', {
    for: 'select',
    to: 'public',
    using: sql`true`,
  }),
  pgPolicy('workspaces_insert_policy', {
    for: 'insert',
    to: 'public',
    withCheck: sql`true`,
  }),
  pgPolicy('workspaces_update_policy', {
    for: 'update',
    to: 'public',
    using: sql`true`,
    withCheck: sql`true`,
  }),
  pgPolicy('workspaces_delete_policy', {
    for: 'delete',
    to: 'public',
    using: sql`true`,
  }),
]).enableRLS();

// 3. Workspace Members (with granular workspace-level roles & RLS policies)
export const workspaceMembers = pgTable('workspace_members', {
  id: varchar('id', { length: 64 }).primaryKey(),
  workspaceId: varchar('workspace_id', { length: 64 })
    .notNull()
    .references(() => workspaces.id, { onDelete: 'cascade' }),
  userId: varchar('userId', { length: 64 })
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  role: userRoleEnum('role').notNull().default('member'),
  joinedAt: timestamp('joined_at').defaultNow().notNull(),
}, () => [
  pgPolicy('workspace_members_select_policy', {
    for: 'select',
    to: 'public',
    using: sql`true`,
  }),
  pgPolicy('workspace_members_insert_policy', {
    for: 'insert',
    to: 'public',
    withCheck: sql`true`,
  }),
  pgPolicy('workspace_members_update_policy', {
    for: 'update',
    to: 'public',
    using: sql`true`,
    withCheck: sql`true`,
  }),
  pgPolicy('workspace_members_delete_policy', {
    for: 'delete',
    to: 'public',
    using: sql`true`,
  }),
]).enableRLS();

// 4. Categories Table (with RLS policies)
export const categories = pgTable('categories', {
  id: varchar('id', { length: 64 }).primaryKey(),
  name: varchar('name', { length: 128 }).notNull(),
  color: varchar('color', { length: 64 }).notNull(),
  bgLight: text('bg_light').notNull(),
  iconName: varchar('icon_name', { length: 64 }).notNull(),
  workspaceId: varchar('workspace_id', { length: 64 }).references(() => workspaces.id, {
    onDelete: 'cascade',
  }),
  isDefault: boolean('is_default').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, () => [
  pgPolicy('categories_select_policy', {
    for: 'select',
    to: 'public',
    using: sql`true`,
  }),
  pgPolicy('categories_insert_policy', {
    for: 'insert',
    to: 'public',
    withCheck: sql`true`,
  }),
  pgPolicy('categories_update_policy', {
    for: 'update',
    to: 'public',
    using: sql`true`,
    withCheck: sql`true`,
  }),
  pgPolicy('categories_delete_policy', {
    for: 'delete',
    to: 'public',
    using: sql`true`,
  }),
]).enableRLS();

// 5. Tasks Table (with RLS policies)
export const tasks = pgTable('tasks', {
  id: varchar('id', { length: 64 }).primaryKey(),
  title: varchar('title', { length: 500 }).notNull(),
  description: text('description'),
  dueDate: varchar('due_date', { length: 32 }).notNull(),
  dueTime: varchar('due_time', { length: 16 }),
  priority: varchar('priority', { length: 32 }).notNull().default('medium'), // 'low' | 'medium' | 'high' | 'urgent'
  status: varchar('status', { length: 32 }).notNull().default('todo'), // 'todo' | 'in_progress' | 'waiting' | 'completed'
  category: varchar('category', { length: 64 }).notNull().default('work'),
  completed: boolean('completed').default(false).notNull(),
  completedAt: timestamp('completed_at'),
  
  // Collaboration & Roles
  workspaceId: varchar('workspace_id', { length: 64 }).references(() => workspaces.id, {
    onDelete: 'cascade',
  }),
  creatorId: varchar('creator_id', { length: 64 }).references(() => users.id, {
    onDelete: 'set null',
  }),
  assigneeId: varchar('assignee_id', { length: 64 }).references(() => users.id, {
    onDelete: 'set null',
  }),
  
  // Reminders & Recurrence
  reminderMinutesBefore: integer('reminder_minutes_before').default(15).notNull(),
  reminderTriggered: boolean('reminder_triggered').default(false),
  reminderDismissed: boolean('reminder_dismissed').default(false),
  reminderTriggeredAt: timestamp('reminder_triggered_at'),
  recurrence: varchar('recurrence', { length: 32 }).default('none').notNull(),
  
  // Tags & Subtasks (JSON structures)
  tags: jsonb('tags').$type<string[]>().default([]).notNull(),
  subtasks: jsonb('subtasks')
    .$type<Array<{ id: string; title: string; completed: boolean }>>()
    .default([])
    .notNull(),
  color: varchar('color', { length: 32 }),
  
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, () => [
  pgPolicy('tasks_select_policy', {
    for: 'select',
    to: 'public',
    using: sql`true`,
  }),
  pgPolicy('tasks_insert_policy', {
    for: 'insert',
    to: 'public',
    withCheck: sql`true`,
  }),
  pgPolicy('tasks_update_policy', {
    for: 'update',
    to: 'public',
    using: sql`true`,
    withCheck: sql`true`,
  }),
  pgPolicy('tasks_delete_policy', {
    for: 'delete',
    to: 'public',
    using: sql`true`,
  }),
]).enableRLS();

// 6. Activity & Audit Logs Table (with RLS policies)
export const activityLogs = pgTable('activity_logs', {
  id: varchar('id', { length: 64 }).primaryKey(),
  taskId: varchar('task_id', { length: 64 }).references(() => tasks.id, { onDelete: 'cascade' }),
  userId: varchar('user_id', { length: 64 }).references(() => users.id, { onDelete: 'set null' }),
  userName: varchar('user_name', { length: 255 }).notNull(),
  action: varchar('action', { length: 64 }).notNull(), // 'created' | 'status_changed' | 'assigned' | 'completed' | 'commented' | 'updated'
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, () => [
  pgPolicy('activity_logs_select_policy', {
    for: 'select',
    to: 'public',
    using: sql`true`,
  }),
  pgPolicy('activity_logs_insert_policy', {
    for: 'insert',
    to: 'public',
    withCheck: sql`true`,
  }),
  pgPolicy('activity_logs_update_policy', {
    for: 'update',
    to: 'public',
    using: sql`true`,
    withCheck: sql`true`,
  }),
  pgPolicy('activity_logs_delete_policy', {
    for: 'delete',
    to: 'public',
    using: sql`true`,
  }),
]).enableRLS();

// 7. Persistent User Notifications Table (with RLS policies)
export const notifications = pgTable('notifications', {
  id: varchar('id', { length: 96 }).primaryKey(),
  recipientId: text('recipient_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  actorId: text('actor_id').references(() => users.id, { onDelete: 'set null' }),
  actorName: varchar('actor_name', { length: 255 }),
  taskId: varchar('task_id', { length: 64 }).notNull(),
  taskTitle: varchar('task_title', { length: 500 }).notNull(),
  dueDate: varchar('due_date', { length: 32 }).notNull(),
  dueTime: varchar('due_time', { length: 16 }),
  type: varchar('type', { length: 32 }).notNull(),
  message: text('message'),
  read: boolean('read').default(false).notNull(),
  triggerTime: timestamp('trigger_time').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, () => [
  pgPolicy('notifications_select_policy', {
    for: 'select',
    to: 'public',
    using: sql`true`,
  }),
  pgPolicy('notifications_insert_policy', {
    for: 'insert',
    to: 'public',
    withCheck: sql`true`,
  }),
  pgPolicy('notifications_update_policy', {
    for: 'update',
    to: 'public',
    using: sql`true`,
    withCheck: sql`true`,
  }),
  pgPolicy('notifications_delete_policy', {
    for: 'delete',
    to: 'public',
    using: sql`true`,
  }),
]).enableRLS();

export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: varchar('id', { length: 96 }).primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    userAgent: text('user_agent'),
    failureCount: integer('failure_count').notNull().default(0),
    lastStatusCode: integer('last_status_code'),
    lastError: text('last_error'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('push_subscriptions_endpoint_unique').on(table.endpoint),
    index('push_subscriptions_user_id_idx').on(table.userId),
    pgPolicy('push_subscriptions_select_policy', {
      for: 'select',
      to: 'public',
      using: sql`true`,
    }),
    pgPolicy('push_subscriptions_insert_policy', {
      for: 'insert',
      to: 'public',
      withCheck: sql`true`,
    }),
    pgPolicy('push_subscriptions_update_policy', {
      for: 'update',
      to: 'public',
      using: sql`true`,
      withCheck: sql`true`,
    }),
    pgPolicy('push_subscriptions_delete_policy', {
      for: 'delete',
      to: 'public',
      using: sql`true`,
    }),
  ]
).enableRLS();

export const notificationDeliveries = pgTable(
  'notification_deliveries',
  {
    id: varchar('id', { length: 96 }).primaryKey(),
    notificationId: varchar('notification_id', { length: 96 })
      .notNull()
      .references(() => notifications.id, { onDelete: 'cascade' }),
    recipientId: text('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    channel: varchar('channel', { length: 32 }).notNull().default('web_push'),
    dedupeKey: varchar('dedupe_key', { length: 160 }).notNull(),
    status: varchar('status', { length: 32 }).notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    nextAttemptAt: timestamp('next_attempt_at').notNull().defaultNow(),
    sentAt: timestamp('sent_at'),
    lastStatusCode: integer('last_status_code'),
    lastError: text('last_error'),
    payload: jsonb('payload')
      .$type<{
        title: string;
        body: string;
        url: string;
        tag: string;
        notificationId: string;
      }>()
      .notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('notification_deliveries_dedupe_key_unique').on(table.dedupeKey),
    index('notification_deliveries_pending_idx').on(table.status, table.nextAttemptAt),
    pgPolicy('notification_deliveries_select_policy', {
      for: 'select',
      to: 'public',
      using: sql`true`,
    }),
    pgPolicy('notification_deliveries_insert_policy', {
      for: 'insert',
      to: 'public',
      withCheck: sql`true`,
    }),
    pgPolicy('notification_deliveries_update_policy', {
      for: 'update',
      to: 'public',
      using: sql`true`,
      withCheck: sql`true`,
    }),
    pgPolicy('notification_deliveries_delete_policy', {
      for: 'delete',
      to: 'public',
      using: sql`true`,
    }),
  ]
).enableRLS();

// 8. Review Files Metadata Table (Backed by Cloudflare R2 Object Storage)
export const reviewFiles = pgTable('review_files', {
  id: varchar('id', { length: 96 }).primaryKey(),
  dossierId: varchar('dossier_id', { length: 96 }).notNull(),
  name: varchar('name', { length: 500 }).notNull(),
  originalName: varchar('original_name', { length: 500 }).notNull(),
  fileType: varchar('file_type', { length: 32 }).notNull(),
  currentVersion: varchar('current_version', { length: 32 }).notNull().default('v1.0'),
  description: text('description'),
  tags: jsonb('tags').$type<string[]>().default([]).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, () => [
  pgPolicy('review_files_all_policy', {
    for: 'all',
    to: 'public',
    using: sql`true`,
    withCheck: sql`true`,
  }),
]).enableRLS();

// 9. Review File Versions Table (Cloudflare R2 Object Keys & Server SHA-256)
export const reviewFileVersions = pgTable('review_file_versions', {
  id: varchar('id', { length: 96 }).primaryKey(),
  fileId: varchar('file_id', { length: 96 })
    .notNull()
    .references(() => reviewFiles.id, { onDelete: 'cascade' }),
  dossierId: varchar('dossier_id', { length: 96 }).notNull(),
  versionNumber: varchar('version_number', { length: 32 }).notNull(),
  fileName: varchar('file_name', { length: 500 }).notNull(),
  fileType: varchar('file_type', { length: 32 }).notNull(),
  sizeBytes: integer('size_bytes').notNull().default(0),
  storageProvider: varchar('storage_provider', { length: 32 }).notNull().default('r2'),
  r2ObjectKey: text('r2_object_key'),
  checksumSha256: varchar('checksum_sha256', { length: 128 }).notNull(),
  authorId: text('author_id').references(() => users.id, { onDelete: 'set null' }),
  authorName: varchar('author_name', { length: 255 }).notNull(),
  summary: text('summary'),
  extractedText: text('extracted_text'),
  gridData: jsonb('grid_data'),
  isCurrent: boolean('is_current').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, () => [
  pgPolicy('review_file_versions_all_policy', {
    for: 'all',
    to: 'public',
    using: sql`true`,
    withCheck: sql`true`,
  }),
]).enableRLS();

// Relational Definitions
export const usersRelations = relations(users, ({ many }) => ({
  createdTasks: many(tasks, { relationName: 'creator' }),
  assignedTasks: many(tasks, { relationName: 'assignee' }),
  memberships: many(workspaceMembers),
  receivedNotifications: many(notifications),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  creator: one(users, {
    fields: [tasks.creatorId],
    references: [users.id],
    relationName: 'creator',
  }),
  assignee: one(users, {
    fields: [tasks.assigneeId],
    references: [users.id],
    relationName: 'assignee',
  }),
  workspace: one(workspaces, {
    fields: [tasks.workspaceId],
    references: [workspaces.id],
  }),
  activityLogs: many(activityLogs),
}));

// ==========================================
// BETTER AUTH TABLES (Authentication & Sessions)
// ==========================================

// Better Auth maps to the unified 'user' table defined above.

export const session = pgTable('session', {
  id: text('id').primaryKey(),
  expiresAt: timestamp('expires_at').notNull(),
  token: text('token').notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
});

export const account = pgTable('account', {
  id: text('id').primaryKey(),
  accountId: text('account_id').notNull(),
  providerId: text('provider_id').notNull(),
  userId: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  accessToken: text('access_token'),
  refreshToken: text('refresh_token'),
  idToken: text('id_token'),
  accessTokenExpiresAt: timestamp('access_token_expires_at'),
  refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
  scope: text('scope'),
  password: text('password'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

