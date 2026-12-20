-- CreateEnum
CREATE TYPE "public"."ReviewSource" AS ENUM ('GOOGLE', 'MANUAL');

-- AlterTable
ALTER TABLE "public"."Car" ADD COLUMN     "cleanPaperwork" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "genuineKms" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "nonAccidental" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "nonFlooded" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "serviceHistory" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "public"."Founder" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "tagline" TEXT NOT NULL DEFAULT '',
    "headline" TEXT NOT NULL DEFAULT '',
    "bio" TEXT[],
    "stats" JSONB NOT NULL DEFAULT '[]',
    "quote" TEXT NOT NULL DEFAULT '',
    "quoteAttribution" TEXT NOT NULL DEFAULT '',
    "photoUrl" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Founder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Client" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "logoUrl" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Review" (
    "id" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "reviewDate" TEXT NOT NULL DEFAULT '',
    "source" "public"."ReviewSource" NOT NULL DEFAULT 'MANUAL',
    "googleReviewId" TEXT,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Founder_active_position_idx" ON "public"."Founder"("active", "position");

-- CreateIndex
CREATE INDEX "Client_active_position_idx" ON "public"."Client"("active", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Review_googleReviewId_key" ON "public"."Review"("googleReviewId");

-- CreateIndex
CREATE INDEX "Review_visible_position_idx" ON "public"."Review"("visible", "position");

-- CreateIndex
CREATE INDEX "Review_source_idx" ON "public"."Review"("source");
