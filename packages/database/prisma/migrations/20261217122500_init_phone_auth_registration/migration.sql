BEGIN;

-- CreateEnum
CREATE TYPE "AuthOtpPurpose" AS ENUM ('REGISTRATION', 'LOGIN', 'PHONE_CHANGE');

-- CreateEnum
CREATE TYPE "AuthOtpStatus" AS ENUM ('PENDING', 'SENT', 'VERIFIED', 'EXPIRED', 'LOCKED', 'SUPERSEDED', 'DELIVERY_FAILED');

-- CreateEnum
CREATE TYPE "AuthLegalDocumentType" AS ENUM ('TERMS_OF_SERVICE', 'PRIVACY_POLICY');

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL;

-- CreateTable
CREATE TABLE "auth_phone_identities" (
    "userId" UUID NOT NULL,
    "phoneE164" VARCHAR(16) NOT NULL,
    "verifiedAt" TIMESTAMPTZ(3) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "auth_phone_identities_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "auth_otp_challenges" (
    "id" UUID NOT NULL,
    "phoneE164" VARCHAR(16) NOT NULL,
    "purpose" "AuthOtpPurpose" NOT NULL,
    "status" "AuthOtpStatus" NOT NULL DEFAULT 'PENDING',
    "codeHash" VARCHAR(64) NOT NULL,
    "keyVersion" INTEGER NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "ipHash" VARCHAR(64),
    "deviceHash" VARCHAR(64),
    "providerReference" VARCHAR(200),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "resendAfter" TIMESTAMPTZ(3) NOT NULL,
    "sentAt" TIMESTAMPTZ(3),
    "verifiedAt" TIMESTAMPTZ(3),
    "consumedAt" TIMESTAMPTZ(3),

    CONSTRAINT "auth_otp_challenges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_registration_grants" (
    "id" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "consumedAt" TIMESTAMPTZ(3),
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "auth_registration_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_rate_limits" (
    "id" UUID NOT NULL,
    "scope" VARCHAR(80) NOT NULL,
    "subjectHash" VARCHAR(64) NOT NULL,
    "windowStart" TIMESTAMPTZ(3) NOT NULL,
    "windowEnd" TIMESTAMPTZ(3) NOT NULL,
    "requestCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "auth_rate_limits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_legal_documents" (
    "id" UUID NOT NULL,
    "type" "AuthLegalDocumentType" NOT NULL,
    "version" VARCHAR(80) NOT NULL,
    "locale" VARCHAR(12) NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "contentHash" VARCHAR(64) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_legal_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_consents" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "documentId" UUID NOT NULL,
    "acceptedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipHash" VARCHAR(64),
    "deviceHash" VARCHAR(64),

    CONSTRAINT "auth_consents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "auth_phone_identities_phoneE164_key" ON "auth_phone_identities"("phoneE164");

-- CreateIndex
CREATE INDEX "auth_otp_challenges_phoneE164_purpose_createdAt_idx" ON "auth_otp_challenges"("phoneE164", "purpose", "createdAt");

-- CreateIndex
CREATE INDEX "auth_otp_challenges_status_expiresAt_idx" ON "auth_otp_challenges"("status", "expiresAt");

-- CreateIndex
CREATE INDEX "auth_otp_challenges_ipHash_createdAt_idx" ON "auth_otp_challenges"("ipHash", "createdAt");

-- CreateIndex
CREATE INDEX "auth_otp_challenges_deviceHash_createdAt_idx" ON "auth_otp_challenges"("deviceHash", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "auth_registration_grants_challengeId_key" ON "auth_registration_grants"("challengeId");

-- CreateIndex
CREATE UNIQUE INDEX "auth_registration_grants_tokenHash_key" ON "auth_registration_grants"("tokenHash");

-- CreateIndex
CREATE INDEX "auth_registration_grants_expiresAt_idx" ON "auth_registration_grants"("expiresAt");

-- CreateIndex
CREATE INDEX "auth_rate_limits_windowEnd_idx" ON "auth_rate_limits"("windowEnd");

-- CreateIndex
CREATE UNIQUE INDEX "auth_rate_limits_scope_subjectHash_windowStart_key" ON "auth_rate_limits"("scope", "subjectHash", "windowStart");

-- CreateIndex
CREATE INDEX "auth_legal_documents_type_locale_isActive_idx" ON "auth_legal_documents"("type", "locale", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "auth_legal_documents_type_version_locale_key" ON "auth_legal_documents"("type", "version", "locale");

-- CreateIndex
CREATE INDEX "auth_consents_userId_acceptedAt_idx" ON "auth_consents"("userId", "acceptedAt");

-- CreateIndex
CREATE UNIQUE INDEX "auth_consents_userId_documentId_key" ON "auth_consents"("userId", "documentId");

-- AddForeignKey
ALTER TABLE "auth_phone_identities" ADD CONSTRAINT "auth_phone_identities_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_registration_grants" ADD CONSTRAINT "auth_registration_grants_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "auth_otp_challenges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_consents" ADD CONSTRAINT "auth_consents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_consents" ADD CONSTRAINT "auth_consents_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "auth_legal_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
