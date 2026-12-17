BEGIN;

-- CreateEnum
CREATE TYPE "ReleaseType" AS ENUM ('SINGLE', 'EP', 'ALBUM');

-- CreateEnum
CREATE TYPE "MusicProductType" AS ENUM ('RELEASE', 'RECORDING');

-- CreateEnum
CREATE TYPE "MusicProductStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED');

-- CreateTable
CREATE TABLE "releases" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(180) NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "description" TEXT,
    "type" "ReleaseType" NOT NULL,
    "status" "PublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "coverKey" VARCHAR(500),
    "upc" VARCHAR(14),
    "releaseDate" DATE,
    "publishedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "releases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "release_tracks" (
    "id" UUID NOT NULL,
    "releaseId" UUID NOT NULL,
    "recordingId" UUID NOT NULL,
    "discNumber" INTEGER NOT NULL DEFAULT 1,
    "trackNumber" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "release_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "release_artists" (
    "releaseId" UUID NOT NULL,
    "artistId" UUID NOT NULL,
    "role" "ArtistCreditRole" NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "release_artists_pkey" PRIMARY KEY ("releaseId","artistId","role")
);

-- CreateTable
CREATE TABLE "music_products" (
    "id" UUID NOT NULL,
    "sku" VARCHAR(100) NOT NULL,
    "type" "MusicProductType" NOT NULL,
    "status" "MusicProductStatus" NOT NULL DEFAULT 'DRAFT',
    "releaseId" UUID,
    "recordingId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "music_products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "music_prices" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "amount" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "validFrom" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "music_prices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "releases_slug_key" ON "releases"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "releases_upc_key" ON "releases"("upc");

-- CreateIndex
CREATE INDEX "releases_type_status_publishedAt_idx" ON "releases"("type", "status", "publishedAt");

-- CreateIndex
CREATE INDEX "releases_status_releaseDate_idx" ON "releases"("status", "releaseDate");

-- CreateIndex
CREATE INDEX "releases_title_idx" ON "releases"("title");

-- CreateIndex
CREATE INDEX "release_tracks_recordingId_idx" ON "release_tracks"("recordingId");

-- CreateIndex
CREATE UNIQUE INDEX "release_tracks_releaseId_discNumber_trackNumber_key" ON "release_tracks"("releaseId", "discNumber", "trackNumber");

-- CreateIndex
CREATE INDEX "release_artists_artistId_idx" ON "release_artists"("artistId");

-- CreateIndex
CREATE UNIQUE INDEX "music_products_sku_key" ON "music_products"("sku");

-- CreateIndex
CREATE INDEX "music_products_status_type_idx" ON "music_products"("status", "type");

-- CreateIndex
CREATE INDEX "music_products_releaseId_idx" ON "music_products"("releaseId");

-- CreateIndex
CREATE INDEX "music_products_recordingId_idx" ON "music_products"("recordingId");

-- CreateIndex
CREATE INDEX "music_prices_productId_currency_isActive_idx" ON "music_prices"("productId", "currency", "isActive");

-- CreateIndex
CREATE INDEX "music_prices_validFrom_validUntil_idx" ON "music_prices"("validFrom", "validUntil");

-- AddForeignKey
ALTER TABLE "release_tracks" ADD CONSTRAINT "release_tracks_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "releases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "release_tracks" ADD CONSTRAINT "release_tracks_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "recordings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "release_artists" ADD CONSTRAINT "release_artists_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "releases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "release_artists" ADD CONSTRAINT "release_artists_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "artists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music_products" ADD CONSTRAINT "music_products_releaseId_fkey" FOREIGN KEY ("releaseId") REFERENCES "releases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music_products" ADD CONSTRAINT "music_products_recordingId_fkey" FOREIGN KEY ("recordingId") REFERENCES "recordings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "music_prices" ADD CONSTRAINT "music_prices_productId_fkey" FOREIGN KEY ("productId") REFERENCES "music_products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ==========================================
-- KODORO_CATALOG_SECURITY_V1
-- ==========================================

-- Informations de publication

ALTER TABLE public.releases
ADD CONSTRAINT releases_title_not_empty
CHECK (length(btrim(title)) > 0);

ALTER TABLE public.releases
ADD CONSTRAINT releases_slug_format
CHECK (
    slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
);

ALTER TABLE public.releases
ADD CONSTRAINT releases_published_at_required
CHECK (
    status <> 'PUBLISHED'
    OR "publishedAt" IS NOT NULL
);

ALTER TABLE public.releases
ADD CONSTRAINT releases_upc_format
CHECK (
    upc IS NULL
    OR upc ~ '^[0-9]{12,14}$'
);

-- Ordre des titres

ALTER TABLE public.release_tracks
ADD CONSTRAINT release_tracks_disc_positive
CHECK ("discNumber" > 0);

ALTER TABLE public.release_tracks
ADD CONSTRAINT release_tracks_number_positive
CHECK ("trackNumber" > 0);

-- Credits artistiques

ALTER TABLE public.release_artists
ADD CONSTRAINT release_artists_position_valid
CHECK (position >= 0);

-- Integrite du produit musical

ALTER TABLE public.music_products
ADD CONSTRAINT music_products_sku_not_empty
CHECK (length(btrim(sku)) > 0);

ALTER TABLE public.music_products
ADD CONSTRAINT music_products_target_valid
CHECK (
    (
        type = 'RELEASE'
        AND "releaseId" IS NOT NULL
        AND "recordingId" IS NULL
    )
    OR
    (
        type = 'RECORDING'
        AND "recordingId" IS NOT NULL
        AND "releaseId" IS NULL
    )
);

-- Un seul produit commercial actif
-- par publication ou enregistrement

CREATE UNIQUE INDEX music_products_active_release_unique
ON public.music_products ("releaseId")
WHERE type = 'RELEASE'
AND status = 'ACTIVE';

CREATE UNIQUE INDEX music_products_active_recording_unique
ON public.music_products ("recordingId")
WHERE type = 'RECORDING'
AND status = 'ACTIVE';

-- Integrite tarifaire

ALTER TABLE public.music_prices
ADD CONSTRAINT music_prices_amount_positive
CHECK (amount > 0);

ALTER TABLE public.music_prices
ADD CONSTRAINT music_prices_currency_format
CHECK (currency ~ '^[A-Z]{3}$');

ALTER TABLE public.music_prices
ADD CONSTRAINT music_prices_period_valid
CHECK (
    "validUntil" IS NULL
    OR "validUntil" > "validFrom"
);

CREATE UNIQUE INDEX music_prices_one_active_currency
ON public.music_prices ("productId", currency)
WHERE "isActive" = true;

-- Fermeture des acces directs

REVOKE ALL ON TABLE
    public.releases,
    public.release_tracks,
    public.release_artists,
    public.music_products,
    public.music_prices
FROM PUBLIC, kodoro_app;

-- Aucun GRANT general sur le catalogue.
-- Les acces publics seront ouverts uniquement
-- via une interface SQL securisee dediee.

COMMIT;
