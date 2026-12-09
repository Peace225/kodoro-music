BEGIN;

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('FAN', 'ARTIST', 'PRODUCER', 'MANAGER', 'MODERATOR', 'FINANCE_MANAGER', 'ADMIN', 'SUPER_ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DISABLED');

-- CreateEnum
CREATE TYPE "ArtistStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "ArtistMemberRole" AS ENUM ('OWNER', 'MANAGER', 'EDITOR');

-- CreateEnum
CREATE TYPE "PublicationStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'APPROVED', 'PUBLISHED', 'REJECTED', 'BLOCKED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ArtistCreditRole" AS ENUM ('PRIMARY', 'FEATURED', 'PERFORMER', 'PRODUCER');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "displayName" VARCHAR(120),
    "countryCode" CHAR(2),
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "userId" UUID NOT NULL,
    "role" "Role" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("userId","role")
);

-- CreateTable
CREATE TABLE "artists" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "stageName" VARCHAR(160) NOT NULL,
    "biography" TEXT,
    "countryCode" CHAR(2),
    "status" "ArtistStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "artists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "artist_members" (
    "artistId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "role" "ArtistMemberRole" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artist_members_pkey" PRIMARY KEY ("artistId","userId")
);

-- CreateTable
CREATE TABLE "musical_works" (
    "id" UUID NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "languageCode" VARCHAR(12),
    "iswc" VARCHAR(20),
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "musical_works_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recordings" (
    "id" UUID NOT NULL,
    "workId" UUID NOT NULL,
    "genreId" UUID,
    "title" VARCHAR(250) NOT NULL,
    "isrc" VARCHAR(12),
    "durationSeconds" INTEGER,
    "status" "PublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "recordings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recording_artists" (
    "recordingId" UUID NOT NULL,
    "artistId" UUID NOT NULL,
    "role" "ArtistCreditRole" NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "recording_artists_pkey" PRIMARY KEY ("recordingId","artistId","role")
);

-- CreateTable
CREATE TABLE "genres" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "genres_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favorites" (
    "userId" UUID NOT NULL,
    "recordingId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("userId","recordingId")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "user_roles_role_idx" ON "user_roles"("role");

-- CreateIndex
CREATE UNIQUE INDEX "artists_slug_key" ON "artists"("slug");

-- CreateIndex
CREATE INDEX "artists_stageName_idx" ON "artists"("stageName");

-- CreateIndex
CREATE INDEX "artists_countryCode_idx" ON "artists"("countryCode");

-- CreateIndex
CREATE INDEX "artist_members_userId_idx" ON "artist_members"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "musical_works_iswc_key" ON "musical_works"("iswc");

-- CreateIndex
CREATE INDEX "musical_works_title_idx" ON "musical_works"("title");

-- CreateIndex
CREATE UNIQUE INDEX "recordings_isrc_key" ON "recordings"("isrc");

-- CreateIndex
CREATE INDEX "recordings_workId_idx" ON "recordings"("workId");

-- CreateIndex
CREATE INDEX "recordings_genreId_idx" ON "recordings"("genreId");

-- CreateIndex
CREATE INDEX "recordings_status_createdAt_idx" ON "recordings"("status", "createdAt");

-- CreateIndex
CREATE INDEX "recordings_title_idx" ON "recordings"("title");

-- CreateIndex
CREATE INDEX "recording_artists_artistId_idx" ON "recording_artists"("artistId");

-- CreateIndex
CREATE UNIQUE INDEX "genres_slug_key" ON "genres"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "genres_name_key" ON "genres"("name");

-- CreateIndex
CREATE INDEX "favorites_recordingId_idx" ON "favorites"("recordingId");

-- CreateIndex
CREATE INDEX "favorites_userId_createdAt_idx" ON "favorites"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist_members" ADD CONSTRAINT "artist_members_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "artists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist_members" ADD CONSTRAINT "artist_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_workId_fkey" FOREIGN KEY ("workId") REFERENCES "musical_works"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recordings" ADD CONSTRAINT "recordings_genreId_fkey" FOREIGN KEY ("genreId") REFERENCES "genres"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recording_artists" ADD CONSTRAINT "recording_artists_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "recordings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recording_artists" ADD CONSTRAINT "recording_artists_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "artists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "recordings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- KODORO MUSIC CORE INTEGRITY

ALTER TABLE "users"
ADD CONSTRAINT "users_email_normalized_check"
CHECK (
  "email" = lower(btrim("email"))
  AND length("email") > 0
);

ALTER TABLE "users"
ADD CONSTRAINT "users_username_normalized_check"
CHECK (
  "username" = lower(btrim("username"))
  AND length("username") > 0
);

ALTER TABLE "users"
ADD CONSTRAINT "users_country_code_check"
CHECK (
  "countryCode" IS NULL
  OR "countryCode" ~ '^[A-Z]{2}$'
);

ALTER TABLE "artists"
ADD CONSTRAINT "artists_country_code_check"
CHECK (
  "countryCode" IS NULL
  OR "countryCode" ~ '^[A-Z]{2}$'
);

ALTER TABLE "artists"
ADD CONSTRAINT "artists_stage_name_check"
CHECK (length(btrim("stageName")) > 0);

ALTER TABLE "musical_works"
ADD CONSTRAINT "musical_works_title_check"
CHECK (length(btrim("title")) > 0);

ALTER TABLE "recordings"
ADD CONSTRAINT "recordings_title_check"
CHECK (length(btrim("title")) > 0);

ALTER TABLE "recordings"
ADD CONSTRAINT "recordings_duration_check"
CHECK (
  "durationSeconds" IS NULL
  OR "durationSeconds" > 0
);

ALTER TABLE "recordings"
ADD CONSTRAINT "recordings_isrc_check"
CHECK (
  "isrc" IS NULL
  OR "isrc" ~ '^[A-Z]{2}[A-Z0-9]{3}[0-9]{7}$'
);

ALTER TABLE "recording_artists"
ADD CONSTRAINT "recording_artists_position_check"
CHECK ("position" >= 0);

ALTER TABLE "genres"
ADD CONSTRAINT "genres_name_check"
CHECK (length(btrim("name")) > 0);

-- Temporary publication lock until rights
-- and licensing controls are implemented.

ALTER TABLE "recordings"
ADD CONSTRAINT "recordings_publication_lock_check"
CHECK ("status" <> 'PUBLISHED');

COMMIT;
