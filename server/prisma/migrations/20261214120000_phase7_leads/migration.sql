-- Phase 7: sell-lead owner/city/photos and test-drive visit type/showroom.

-- CreateEnum
CREATE TYPE "public"."TestDriveVisitType" AS ENUM ('SHOWROOM', 'HOME');

-- AlterTable
ALTER TABLE "public"."SellLead" ADD COLUMN     "city" TEXT,
ADD COLUMN     "ownerCount" INTEGER,
ADD COLUMN     "photos" TEXT[];

-- AlterTable
ALTER TABLE "public"."TestDriveBooking" ADD COLUMN     "showroomId" TEXT,
ADD COLUMN     "visitType" "public"."TestDriveVisitType" NOT NULL DEFAULT 'SHOWROOM';

-- AddForeignKey
ALTER TABLE "public"."TestDriveBooking" ADD CONSTRAINT "TestDriveBooking_showroomId_fkey" FOREIGN KEY ("showroomId") REFERENCES "public"."Showroom"("id") ON DELETE SET NULL ON UPDATE CASCADE;
