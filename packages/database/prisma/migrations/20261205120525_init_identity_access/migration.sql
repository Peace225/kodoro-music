BEGIN;

-- CreateEnum
CREATE TYPE "AuthTokenPurpose" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

-- CreateEnum
CREATE TYPE "ProfileVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "OrganizationType" AS ENUM ('RECORD_LABEL', 'RECORDING_STUDIO', 'MUSIC_PUBLISHER', 'DISTRIBUTION_COMPANY', 'ARTIST_AGENCY', 'EVENT_COMPANY', 'MEDIA_COMPANY', 'TRAINING_INSTITUTION', 'CULTURAL_INSTITUTION', 'RIGHTS_ORGANIZATION', 'ASSOCIATION', 'OTHER');

-- CreateEnum
CREATE TYPE "OrganizationMemberRole" AS ENUM ('OWNER', 'ADMIN', 'MANAGER', 'MEMBER', 'VIEWER');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED', 'REVOKED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Role" ADD VALUE 'SONGWRITER';
ALTER TYPE "Role" ADD VALUE 'SOUND_ENGINEER';
ALTER TYPE "Role" ADD VALUE 'DJ';
ALTER TYPE "Role" ADD VALUE 'LABEL_MANAGER';
ALTER TYPE "Role" ADD VALUE 'DISTRIBUTOR';
ALTER TYPE "Role" ADD VALUE 'PUBLISHER';
ALTER TYPE "Role" ADD VALUE 'PROMOTER';
ALTER TYPE "Role" ADD VALUE 'EVENT_ORGANIZER';
ALTER TYPE "Role" ADD VALUE 'BOOKING_AGENT';
ALTER TYPE "Role" ADD VALUE 'MUSIC_JOURNALIST';
ALTER TYPE "Role" ADD VALUE 'TRAINER';
ALTER TYPE "Role" ADD VALUE 'STUDENT';
ALTER TYPE "Role" ADD VALUE 'CULTURAL_OFFICER';
ALTER TYPE "Role" ADD VALUE 'RIGHTS_MANAGER';
ALTER TYPE "Role" ADD VALUE 'SUPPORT_AGENT';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "emailVerifiedAt" TIMESTAMPTZ(3),
ADD COLUMN     "lastLoginAt" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "auth_credentials" (
    "userId" UUID NOT NULL,
    "passwordHash" VARCHAR(512) NOT NULL,
    "passwordChangedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "auth_credentials_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "refreshTokenHash" VARCHAR(128) NOT NULL,
    "familyId" UUID NOT NULL,
    "deviceName" VARCHAR(200),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_tokens" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" VARCHAR(128) NOT NULL,
    "purpose" "AuthTokenPurpose" NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "consumedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_login_attempts" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "identifierHash" VARCHAR(128),
    "ipHash" VARCHAR(128),
    "success" BOOLEAN NOT NULL,
    "reasonCode" VARCHAR(80),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_login_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listener_profiles" (
    "userId" UUID NOT NULL,
    "avatarKey" VARCHAR(500),
    "biography" TEXT,
    "preferredLanguage" VARCHAR(12) NOT NULL DEFAULT 'fr',
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "listener_profiles_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "professional_profiles" (
    "userId" UUID NOT NULL,
    "professionalName" VARCHAR(160) NOT NULL,
    "headline" VARCHAR(200),
    "biography" TEXT,
    "city" VARCHAR(100),
    "websiteUrl" VARCHAR(500),
    "avatarKey" VARCHAR(500),
    "yearsOfExperience" INTEGER,
    "availableForWork" BOOLEAN NOT NULL DEFAULT false,
    "verificationStatus" "ProfileVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "professional_profiles_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "staff_profiles" (
    "userId" UUID NOT NULL,
    "employeeRef" VARCHAR(80) NOT NULL,
    "department" VARCHAR(120) NOT NULL,
    "jobTitle" VARCHAR(160) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "staff_profiles_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "legalName" VARCHAR(250) NOT NULL,
    "displayName" VARCHAR(200) NOT NULL,
    "type" "OrganizationType" NOT NULL,
    "countryCode" CHAR(2) NOT NULL,
    "city" VARCHAR(120),
    "registrationNumber" VARCHAR(120),
    "description" TEXT,
    "websiteUrl" VARCHAR(500),
    "logoKey" VARCHAR(500),
    "verificationStatus" "ProfileVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organization_members" (
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "OrganizationMemberRole" NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'INVITED',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "organization_members_pkey" PRIMARY KEY ("organizationId","userId")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "code" VARCHAR(160) NOT NULL,
    "module" VARCHAR(80) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role" "Role" NOT NULL,
    "permissionId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role","permissionId")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actorId" UUID,
    "action" VARCHAR(160) NOT NULL,
    "resourceType" VARCHAR(120) NOT NULL,
    "resourceId" VARCHAR(160),
    "requestId" VARCHAR(120),
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_mfa_factors" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "label" VARCHAR(120),
    "secretCiphertext" TEXT NOT NULL,
    "keyVersion" INTEGER NOT NULL,
    "lastUsedStep" BIGINT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" TIMESTAMPTZ(3),
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "auth_mfa_factors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_recovery_codes" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "codeHash" VARCHAR(128) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "consumedAt" TIMESTAMPTZ(3),
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "auth_recovery_codes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_refreshTokenHash_key" ON "auth_sessions"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "auth_sessions_userId_revokedAt_idx" ON "auth_sessions"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "auth_sessions_familyId_idx" ON "auth_sessions"("familyId");

-- CreateIndex
CREATE INDEX "auth_sessions_expiresAt_idx" ON "auth_sessions"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "auth_tokens_tokenHash_key" ON "auth_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "auth_tokens_userId_purpose_idx" ON "auth_tokens"("userId", "purpose");

-- CreateIndex
CREATE INDEX "auth_tokens_expiresAt_idx" ON "auth_tokens"("expiresAt");

-- CreateIndex
CREATE INDEX "auth_login_attempts_userId_createdAt_idx" ON "auth_login_attempts"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "auth_login_attempts_identifierHash_createdAt_idx" ON "auth_login_attempts"("identifierHash", "createdAt");

-- CreateIndex
CREATE INDEX "auth_login_attempts_ipHash_createdAt_idx" ON "auth_login_attempts"("ipHash", "createdAt");

-- CreateIndex
CREATE INDEX "auth_login_attempts_createdAt_idx" ON "auth_login_attempts"("createdAt");

-- CreateIndex
CREATE INDEX "professional_profiles_verificationStatus_idx" ON "professional_profiles"("verificationStatus");

-- CreateIndex
CREATE INDEX "professional_profiles_professionalName_idx" ON "professional_profiles"("professionalName");

-- CreateIndex
CREATE UNIQUE INDEX "staff_profiles_employeeRef_key" ON "staff_profiles"("employeeRef");

-- CreateIndex
CREATE UNIQUE INDEX "organizations_slug_key" ON "organizations"("slug");

-- CreateIndex
CREATE INDEX "organizations_type_countryCode_idx" ON "organizations"("type", "countryCode");

-- CreateIndex
CREATE INDEX "organizations_verificationStatus_idx" ON "organizations"("verificationStatus");

-- CreateIndex
CREATE INDEX "organization_members_userId_status_idx" ON "organization_members"("userId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

-- CreateIndex
CREATE INDEX "permissions_module_idx" ON "permissions"("module");

-- CreateIndex
CREATE INDEX "role_permissions_permissionId_idx" ON "role_permissions"("permissionId");

-- CreateIndex
CREATE INDEX "audit_logs_actorId_createdAt_idx" ON "audit_logs"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_resourceType_resourceId_idx" ON "audit_logs"("resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "audit_logs_action_createdAt_idx" ON "audit_logs"("action", "createdAt");

-- CreateIndex
CREATE INDEX "audit_logs_createdAt_idx" ON "audit_logs"("createdAt");

-- CreateIndex
CREATE INDEX "auth_mfa_factors_userId_revokedAt_idx" ON "auth_mfa_factors"("userId", "revokedAt");

-- CreateIndex
CREATE UNIQUE INDEX "auth_recovery_codes_codeHash_key" ON "auth_recovery_codes"("codeHash");

-- CreateIndex
CREATE INDEX "auth_recovery_codes_userId_consumedAt_idx" ON "auth_recovery_codes"("userId", "consumedAt");

-- AddForeignKey
ALTER TABLE "auth_credentials" ADD CONSTRAINT "auth_credentials_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_login_attempts" ADD CONSTRAINT "auth_login_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listener_profiles" ADD CONSTRAINT "listener_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "professional_profiles" ADD CONSTRAINT "professional_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_profiles" ADD CONSTRAINT "staff_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_members" ADD CONSTRAINT "organization_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_mfa_factors" ADD CONSTRAINT "auth_mfa_factors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_recovery_codes" ADD CONSTRAINT "auth_recovery_codes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- KODORO AUTH SECURITY INTEGRITY

ALTER TABLE "auth_credentials"
ADD CONSTRAINT "auth_credentials_password_hash_check"
CHECK (
  "passwordHash" LIKE '$argon2id$%'
  AND length("passwordHash") >= 60
);

ALTER TABLE "auth_sessions"
ADD CONSTRAINT "auth_sessions_refresh_hash_check"
CHECK ("refreshTokenHash" ~ '^[a-f0-9]{64}$');

ALTER TABLE "auth_sessions"
ADD CONSTRAINT "auth_sessions_expiration_check"
CHECK ("expiresAt" > "createdAt");

ALTER TABLE "auth_sessions"
ADD CONSTRAINT "auth_sessions_last_used_check"
CHECK (
  "lastUsedAt" >= "createdAt"
  AND "lastUsedAt" <= "expiresAt"
);

ALTER TABLE "auth_sessions"
ADD CONSTRAINT "auth_sessions_revocation_check"
CHECK (
  "revokedAt" IS NULL
  OR "revokedAt" >= "createdAt"
);

ALTER TABLE "auth_tokens"
ADD CONSTRAINT "auth_tokens_hash_check"
CHECK ("tokenHash" ~ '^[a-f0-9]{64}$');

ALTER TABLE "auth_tokens"
ADD CONSTRAINT "auth_tokens_expiration_check"
CHECK ("expiresAt" > "createdAt");

ALTER TABLE "auth_tokens"
ADD CONSTRAINT "auth_tokens_consumption_check"
CHECK (
  "consumedAt" IS NULL
  OR (
    "consumedAt" >= "createdAt"
    AND "consumedAt" <= "expiresAt"
  )
);

ALTER TABLE "professional_profiles"
ADD CONSTRAINT "professional_experience_check"
CHECK (
  "yearsOfExperience" IS NULL
  OR "yearsOfExperience" >= 0
);

ALTER TABLE "professional_profiles"
ADD CONSTRAINT "professional_name_check"
CHECK (length(btrim("professionalName")) > 0);

ALTER TABLE "organizations"
ADD CONSTRAINT "organizations_country_code_check"
CHECK ("countryCode" ~ '^[A-Z]{2}$');

ALTER TABLE "organizations"
ADD CONSTRAINT "organizations_legal_name_check"
CHECK (length(btrim("legalName")) > 0);

ALTER TABLE "organizations"
ADD CONSTRAINT "organizations_display_name_check"
CHECK (length(btrim("displayName")) > 0);

ALTER TABLE "permissions"
ADD CONSTRAINT "permissions_code_check"
CHECK ("code" ~ '^[a-z][a-z0-9_.:-]*$');

ALTER TABLE "auth_mfa_factors"
ADD CONSTRAINT "auth_mfa_ciphertext_check"
CHECK (length(btrim("secretCiphertext")) > 0);

ALTER TABLE "auth_mfa_factors"
ADD CONSTRAINT "auth_mfa_key_version_check"
CHECK ("keyVersion" >= 1);

ALTER TABLE "auth_mfa_factors"
ADD CONSTRAINT "auth_mfa_replay_step_check"
CHECK (
  "lastUsedStep" IS NULL
  OR "lastUsedStep" >= 0
);

ALTER TABLE "auth_mfa_factors"
ADD CONSTRAINT "auth_mfa_verification_date_check"
CHECK (
  "verifiedAt" IS NULL
  OR "verifiedAt" >= "createdAt"
);

ALTER TABLE "auth_mfa_factors"
ADD CONSTRAINT "auth_mfa_revocation_check"
CHECK (
  "revokedAt" IS NULL
  OR "revokedAt" >= "createdAt"
);

ALTER TABLE "auth_recovery_codes"
ADD CONSTRAINT "auth_recovery_hash_check"
CHECK ("codeHash" ~ '^[a-f0-9]{64}$');

ALTER TABLE "auth_recovery_codes"
ADD CONSTRAINT "auth_recovery_consumption_check"
CHECK (
  "consumedAt" IS NULL
  OR "consumedAt" >= "createdAt"
);

ALTER TABLE "auth_recovery_codes"
ADD CONSTRAINT "auth_recovery_revocation_check"
CHECK (
  "revokedAt" IS NULL
  OR "revokedAt" >= "createdAt"
);

COMMIT;
