import type { MigrationInterface, QueryRunner } from 'typeorm';

const ENUM_STATEMENTS = [
  `CREATE TYPE "email_sender_mode_enum" AS ENUM ('SYSTEM', 'USER_GMAIL')`,
  `CREATE TYPE "gmail_connection_status_enum" AS ENUM ('CONNECTED', 'REAUTH_REQUIRED', 'REVOKED')`,
  `CREATE TYPE "event_status_enum" AS ENUM ('ACTIVE', 'COMPLETED', 'CANCELLED')`,
  `CREATE TYPE "reminder_unit_enum" AS ENUM ('MINUTE', 'HOUR', 'DAY', 'WEEK', 'MONTH', 'YEAR')`,
  `CREATE TYPE "reminder_type_enum" AS ENUM ('BEFORE', 'AFTER')`,
  `CREATE TYPE "recurrence_frequency_enum" AS ENUM ('DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY', 'CUSTOM')`,
  `CREATE TYPE "notification_channel_enum" AS ENUM ('EMAIL', 'TELEGRAM')`,
  `CREATE TYPE "notification_occurrence_type_enum" AS ENUM ('BASE', 'RECURRING')`,
  `CREATE TYPE "notification_status_enum" AS ENUM ('PENDING', 'SENT', 'FAILED', 'CANCELLED')`,
  `CREATE TYPE "scheduled_message_status_enum" AS ENUM ('PENDING', 'SENT', 'FAILED', 'CANCELLED')`,
  `CREATE TYPE "notification_log_status_enum" AS ENUM ('SENT', 'FAILED')`,
  `CREATE TYPE "delivery_provider_enum" AS ENUM ('SMTP', 'GMAIL_API', 'TELEGRAM_BOT_API')`,
] as const;

const TABLE_STATEMENTS = [
  `CREATE TABLE "users" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "google_id" character varying(255) NOT NULL,
    "name" character varying(160) NOT NULL,
    "email" character varying(320) NOT NULL,
    "avatar" character varying(2048),
    "timezone" character varying(64) NOT NULL DEFAULT 'UTC',
    "telegram_chat_id" character varying(64),
    "email_notification_enabled" boolean NOT NULL DEFAULT true,
    "telegram_notification_enabled" boolean NOT NULL DEFAULT false,
    "email_sender_mode" "email_sender_mode_enum" NOT NULL DEFAULT 'SYSTEM',
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "pk_users" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE "gmail_connections" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "user_id" uuid NOT NULL,
    "google_account_id" character varying(255) NOT NULL,
    "gmail_address" character varying(320) NOT NULL,
    "encrypted_refresh_token" text NOT NULL,
    "token_iv" character varying(32) NOT NULL,
    "token_auth_tag" character varying(32) NOT NULL,
    "encryption_key_id" character varying(64) NOT NULL,
    "scopes" character varying(1024) NOT NULL,
    "status" "gmail_connection_status_enum" NOT NULL DEFAULT 'CONNECTED',
    "connected_at" timestamptz NOT NULL,
    "last_used_at" timestamptz,
    "last_error_at" timestamptz,
    "revoked_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "pk_gmail_connections" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE "events" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "user_id" uuid NOT NULL,
    "title" character varying(160) NOT NULL,
    "description" text,
    "event_date" date NOT NULL,
    "event_time" time without time zone NOT NULL DEFAULT '09:00:00',
    "timezone" character varying(64) NOT NULL,
    "category" character varying(80) NOT NULL,
    "status" "event_status_enum" NOT NULL DEFAULT 'ACTIVE',
    "is_recurring" boolean NOT NULL DEFAULT false,
    "deleted_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "pk_events" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE "reminder_patterns" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "user_id" uuid NOT NULL,
    "name" character varying(120) NOT NULL,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "pk_reminder_patterns" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE "reminder_rules" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "event_id" uuid,
    "pattern_id" uuid,
    "amount" integer NOT NULL,
    "unit" "reminder_unit_enum" NOT NULL,
    "type" "reminder_type_enum" NOT NULL,
    CONSTRAINT "pk_reminder_rules" PRIMARY KEY ("id"),
    CONSTRAINT "ck_reminder_rules_single_parent" CHECK (
      ("event_id" IS NOT NULL AND "pattern_id" IS NULL)
      OR ("event_id" IS NULL AND "pattern_id" IS NOT NULL)
    ),
    CONSTRAINT "ck_reminder_rules_non_negative_amount" CHECK ("amount" >= 0)
  )`,
  `CREATE TABLE "recurring_rules" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "event_id" uuid NOT NULL,
    "frequency" "recurrence_frequency_enum" NOT NULL,
    "interval" integer NOT NULL DEFAULT 1,
    "start_date" date NOT NULL,
    "end_date" date,
    CONSTRAINT "pk_recurring_rules" PRIMARY KEY ("id"),
    CONSTRAINT "ck_recurring_rules_positive_interval" CHECK ("interval" > 0),
    CONSTRAINT "ck_recurring_rules_valid_date_range" CHECK (
      "end_date" IS NULL OR "end_date" >= "start_date"
    )
  )`,
  `CREATE TABLE "notifications" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "user_id" uuid NOT NULL,
    "event_id" uuid NOT NULL,
    "occurrence_type" "notification_occurrence_type_enum" NOT NULL DEFAULT 'BASE',
    "occurrence_date" date NOT NULL,
    "channel" "notification_channel_enum" NOT NULL,
    "scheduled_at" timestamptz NOT NULL,
    "status" "notification_status_enum" NOT NULL DEFAULT 'PENDING',
    "retry_count" integer NOT NULL DEFAULT 0,
    "claim_token" uuid,
    "claimed_at" timestamptz,
    "claim_expires_at" timestamptz,
    "sent_at" timestamptz,
    CONSTRAINT "pk_notifications" PRIMARY KEY ("id"),
    CONSTRAINT "ck_notifications_non_negative_retry_count" CHECK ("retry_count" >= 0),
    CONSTRAINT "ck_notifications_complete_claim" CHECK (
      ("claim_token" IS NULL AND "claimed_at" IS NULL AND "claim_expires_at" IS NULL)
      OR (
        "claim_token" IS NOT NULL
        AND "claimed_at" IS NOT NULL
        AND "claim_expires_at" IS NOT NULL
        AND "claim_expires_at" > "claimed_at"
      )
    )
  )`,
  `CREATE TABLE "scheduled_messages" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "user_id" uuid NOT NULL,
    "channel" "notification_channel_enum" NOT NULL,
    "recipient" character varying(320) NOT NULL,
    "message" text NOT NULL,
    "scheduled_at" timestamptz NOT NULL,
    "status" "scheduled_message_status_enum" NOT NULL DEFAULT 'PENDING',
    "retry_count" integer NOT NULL DEFAULT 0,
    "claim_token" uuid,
    "claimed_at" timestamptz,
    "claim_expires_at" timestamptz,
    "sent_at" timestamptz,
    "created_at" timestamptz NOT NULL DEFAULT now(),
    "updated_at" timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT "pk_scheduled_messages" PRIMARY KEY ("id"),
    CONSTRAINT "ck_scheduled_messages_non_negative_retry_count" CHECK ("retry_count" >= 0),
    CONSTRAINT "ck_scheduled_messages_complete_claim" CHECK (
      ("claim_token" IS NULL AND "claimed_at" IS NULL AND "claim_expires_at" IS NULL)
      OR (
        "claim_token" IS NOT NULL
        AND "claimed_at" IS NOT NULL
        AND "claim_expires_at" IS NOT NULL
        AND "claim_expires_at" > "claimed_at"
      )
    )
  )`,
  `CREATE TABLE "notification_logs" (
    "id" uuid NOT NULL DEFAULT gen_random_uuid(),
    "notification_id" uuid,
    "scheduled_message_id" uuid,
    "channel" "notification_channel_enum" NOT NULL,
    "status" "notification_log_status_enum" NOT NULL,
    "error_message" character varying(2000),
    "provider" "delivery_provider_enum",
    "sender_address" character varying(320),
    "provider_message_id" character varying(512),
    "sent_at" timestamptz NOT NULL,
    CONSTRAINT "pk_notification_logs" PRIMARY KEY ("id"),
    CONSTRAINT "ck_notification_logs_single_source" CHECK (
      ("notification_id" IS NOT NULL AND "scheduled_message_id" IS NULL)
      OR ("notification_id" IS NULL AND "scheduled_message_id" IS NOT NULL)
    )
  )`,
] as const;

const FOREIGN_KEY_STATEMENTS = [
  `ALTER TABLE "gmail_connections"
    ADD CONSTRAINT "fk_gmail_connections_user"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE`,
  `ALTER TABLE "events"
    ADD CONSTRAINT "fk_events_user"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE`,
  `ALTER TABLE "reminder_patterns"
    ADD CONSTRAINT "fk_reminder_patterns_user"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE`,
  `ALTER TABLE "reminder_rules"
    ADD CONSTRAINT "fk_reminder_rules_event"
    FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE`,
  `ALTER TABLE "reminder_rules"
    ADD CONSTRAINT "fk_reminder_rules_pattern"
    FOREIGN KEY ("pattern_id") REFERENCES "reminder_patterns"("id") ON DELETE CASCADE`,
  `ALTER TABLE "recurring_rules"
    ADD CONSTRAINT "fk_recurring_rules_event"
    FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE`,
  `ALTER TABLE "notifications"
    ADD CONSTRAINT "fk_notifications_user"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE`,
  `ALTER TABLE "notifications"
    ADD CONSTRAINT "fk_notifications_event"
    FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE`,
  `ALTER TABLE "scheduled_messages"
    ADD CONSTRAINT "fk_scheduled_messages_user"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE`,
  `ALTER TABLE "notification_logs"
    ADD CONSTRAINT "fk_notification_logs_notification"
    FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE`,
  `ALTER TABLE "notification_logs"
    ADD CONSTRAINT "fk_notification_logs_scheduled_message"
    FOREIGN KEY ("scheduled_message_id") REFERENCES "scheduled_messages"("id") ON DELETE CASCADE`,
] as const;

const INDEX_STATEMENTS = [
  `CREATE UNIQUE INDEX "uq_users_google_id" ON "users" ("google_id")`,
  `CREATE UNIQUE INDEX "uq_users_email" ON "users" ("email")`,
  `CREATE UNIQUE INDEX "uq_users_telegram_chat_id"
    ON "users" ("telegram_chat_id")
    WHERE "telegram_chat_id" IS NOT NULL`,
  `CREATE UNIQUE INDEX "uq_gmail_connections_user" ON "gmail_connections" ("user_id")`,
  `CREATE UNIQUE INDEX "uq_gmail_connections_google_account"
    ON "gmail_connections" ("google_account_id")`,
  `CREATE INDEX "idx_events_user_date" ON "events" ("user_id", "event_date")`,
  `CREATE INDEX "idx_events_user_status" ON "events" ("user_id", "status")`,
  `CREATE INDEX "idx_events_active_user_date"
    ON "events" ("user_id", "event_date", "id")
    WHERE "deleted_at" IS NULL`,
  `CREATE INDEX "idx_events_active_user_status"
    ON "events" ("user_id", "status", "id")
    WHERE "deleted_at" IS NULL`,
  `CREATE INDEX "idx_events_title_trgm"
    ON "events" USING gin ("title" gin_trgm_ops)
    WHERE "deleted_at" IS NULL`,
  `CREATE INDEX "idx_events_description_trgm"
    ON "events" USING gin ("description" gin_trgm_ops)
    WHERE "deleted_at" IS NULL AND "description" IS NOT NULL`,
  `CREATE UNIQUE INDEX "uq_reminder_patterns_user_name"
    ON "reminder_patterns" ("user_id", "name")`,
  `CREATE INDEX "idx_reminder_rules_event" ON "reminder_rules" ("event_id")`,
  `CREATE INDEX "idx_reminder_rules_pattern" ON "reminder_rules" ("pattern_id")`,
  `CREATE UNIQUE INDEX "uq_reminder_rules_event_tuple"
    ON "reminder_rules" ("event_id", "amount", "unit", "type")
    WHERE "event_id" IS NOT NULL`,
  `CREATE UNIQUE INDEX "uq_reminder_rules_pattern_tuple"
    ON "reminder_rules" ("pattern_id", "amount", "unit", "type")
    WHERE "pattern_id" IS NOT NULL`,
  `CREATE UNIQUE INDEX "uq_recurring_rules_event" ON "recurring_rules" ("event_id")`,
  `CREATE INDEX "idx_notifications_user_scheduled"
    ON "notifications" ("user_id", "scheduled_at")`,
  `CREATE INDEX "idx_notifications_due_claim"
    ON "notifications" ("status", "scheduled_at", "claim_expires_at")`,
  `CREATE UNIQUE INDEX "uq_notifications_event_occurrence_channel_schedule"
    ON "notifications" (
      "event_id",
      "occurrence_type",
      "occurrence_date",
      "channel",
      "scheduled_at"
    )`,
  `CREATE UNIQUE INDEX "uq_notifications_claim_token"
    ON "notifications" ("claim_token")
    WHERE "claim_token" IS NOT NULL`,
  `CREATE INDEX "idx_notifications_due"
    ON "notifications" ("scheduled_at", "id")
    WHERE "status" = 'PENDING'`,
  `CREATE INDEX "idx_scheduled_messages_user_scheduled"
    ON "scheduled_messages" ("user_id", "scheduled_at")`,
  `CREATE INDEX "idx_scheduled_messages_due_claim"
    ON "scheduled_messages" ("status", "scheduled_at", "claim_expires_at")`,
  `CREATE UNIQUE INDEX "uq_scheduled_messages_claim_token"
    ON "scheduled_messages" ("claim_token")
    WHERE "claim_token" IS NOT NULL`,
  `CREATE INDEX "idx_scheduled_messages_due"
    ON "scheduled_messages" ("scheduled_at", "id")
    WHERE "status" = 'PENDING'`,
  `CREATE INDEX "idx_scheduled_messages_user_status_scheduled"
    ON "scheduled_messages" ("user_id", "status", "scheduled_at" DESC)`,
  `CREATE INDEX "idx_notification_logs_notification"
    ON "notification_logs" ("notification_id")`,
  `CREATE INDEX "idx_notification_logs_scheduled_message"
    ON "notification_logs" ("scheduled_message_id")`,
  `CREATE INDEX "idx_notification_logs_notification_sent"
    ON "notification_logs" ("notification_id", "sent_at" DESC)`,
  `CREATE INDEX "idx_notification_logs_scheduled_message_sent"
    ON "notification_logs" ("scheduled_message_id", "sent_at" DESC)`,
] as const;

const DROP_TABLE_STATEMENTS = [
  `DROP TABLE IF EXISTS "notification_logs"`,
  `DROP TABLE IF EXISTS "scheduled_messages"`,
  `DROP TABLE IF EXISTS "notifications"`,
  `DROP TABLE IF EXISTS "recurring_rules"`,
  `DROP TABLE IF EXISTS "reminder_rules"`,
  `DROP TABLE IF EXISTS "reminder_patterns"`,
  `DROP TABLE IF EXISTS "events"`,
  `DROP TABLE IF EXISTS "gmail_connections"`,
  `DROP TABLE IF EXISTS "users"`,
] as const;

const DROP_ENUM_STATEMENTS = [
  `DROP TYPE IF EXISTS "delivery_provider_enum"`,
  `DROP TYPE IF EXISTS "notification_log_status_enum"`,
  `DROP TYPE IF EXISTS "scheduled_message_status_enum"`,
  `DROP TYPE IF EXISTS "notification_status_enum"`,
  `DROP TYPE IF EXISTS "notification_occurrence_type_enum"`,
  `DROP TYPE IF EXISTS "notification_channel_enum"`,
  `DROP TYPE IF EXISTS "recurrence_frequency_enum"`,
  `DROP TYPE IF EXISTS "reminder_type_enum"`,
  `DROP TYPE IF EXISTS "reminder_unit_enum"`,
  `DROP TYPE IF EXISTS "event_status_enum"`,
  `DROP TYPE IF EXISTS "gmail_connection_status_enum"`,
  `DROP TYPE IF EXISTS "email_sender_mode_enum"`,
] as const;

async function executeStatements(
  queryRunner: QueryRunner,
  statements: readonly string[],
): Promise<void> {
  for (const statement of statements) {
    await queryRunner.query(statement);
  }
}

export class InitialSchema1710000000000 implements MigrationInterface {
  public readonly name = 'InitialSchema1710000000000';
  public async up(queryRunner: QueryRunner): Promise<void> {
    await executeStatements(queryRunner, [
      `CREATE EXTENSION IF NOT EXISTS "pgcrypto"`,
      `CREATE EXTENSION IF NOT EXISTS "pg_trgm"`,
    ]);
    await executeStatements(queryRunner, ENUM_STATEMENTS);
    await executeStatements(queryRunner, TABLE_STATEMENTS);
    await executeStatements(queryRunner, FOREIGN_KEY_STATEMENTS);
    await executeStatements(queryRunner, INDEX_STATEMENTS);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await executeStatements(queryRunner, DROP_TABLE_STATEMENTS);
    await executeStatements(queryRunner, DROP_ENUM_STATEMENTS);
  }
}
