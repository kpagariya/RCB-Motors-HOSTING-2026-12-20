-- Phase 4: lead pipeline, read state, follow-ups and showroom ordering.

-- EnquiryStatus: QUALIFIED -> NEGOTIATION, CLOSED -> WON.
BEGIN;
CREATE TYPE "public"."EnquiryStatus_new" AS ENUM ('NEW', 'CONTACTED', 'TEST_DRIVE', 'NEGOTIATION', 'WON', 'LOST');
ALTER TABLE "public"."Enquiry" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "public"."Enquiry" ALTER COLUMN "status" TYPE "public"."EnquiryStatus_new" USING (
  CASE "status"::text
    WHEN 'QUALIFIED' THEN 'NEGOTIATION'
    WHEN 'CLOSED' THEN 'WON'
    ELSE "status"::text
  END
)::"public"."EnquiryStatus_new";
ALTER TYPE "public"."EnquiryStatus" RENAME TO "EnquiryStatus_old";
ALTER TYPE "public"."EnquiryStatus_new" RENAME TO "EnquiryStatus";
DROP TYPE "public"."EnquiryStatus_old";
ALTER TABLE "public"."Enquiry" ALTER COLUMN "status" SET DEFAULT 'NEW';
COMMIT;

-- SellLeadStatus: CLOSED -> WON, and adopt the shared pipeline.
BEGIN;
CREATE TYPE "public"."SellLeadStatus_new" AS ENUM ('NEW', 'CONTACTED', 'TEST_DRIVE', 'NEGOTIATION', 'WON', 'LOST');
ALTER TABLE "public"."SellLead" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "public"."SellLead" ALTER COLUMN "status" TYPE "public"."SellLeadStatus_new" USING (
  CASE "status"::text
    WHEN 'CLOSED' THEN 'WON'
    ELSE "status"::text
  END
)::"public"."SellLeadStatus_new";
ALTER TYPE "public"."SellLeadStatus" RENAME TO "SellLeadStatus_old";
ALTER TYPE "public"."SellLeadStatus_new" RENAME TO "SellLeadStatus";
DROP TYPE "public"."SellLeadStatus_old";
ALTER TABLE "public"."SellLead" ALTER COLUMN "status" SET DEFAULT 'NEW';
COMMIT;

ALTER TABLE "public"."Enquiry" ADD COLUMN "adminNotes" TEXT,
ADD COLUMN "followUpAt" TIMESTAMP(3),
ADD COLUMN "isRead" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "public"."NotifyRequest" ADD COLUMN "adminNotes" TEXT,
ADD COLUMN "followUpAt" TIMESTAMP(3),
ADD COLUMN "isRead" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "public"."SellLead" ADD COLUMN "adminNotes" TEXT,
ADD COLUMN "followUpAt" TIMESTAMP(3),
ADD COLUMN "isRead" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "public"."Showroom" ADD COLUMN "order" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "public"."TestDriveBooking" ADD COLUMN "adminNotes" TEXT,
ADD COLUMN "followUpAt" TIMESTAMP(3),
ADD COLUMN "isRead" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "Enquiry_followUpAt_idx" ON "public"."Enquiry"("followUpAt");
CREATE INDEX "Enquiry_isRead_idx" ON "public"."Enquiry"("isRead");
CREATE INDEX "NotifyRequest_followUpAt_idx" ON "public"."NotifyRequest"("followUpAt");
CREATE INDEX "NotifyRequest_isRead_idx" ON "public"."NotifyRequest"("isRead");
CREATE INDEX "SellLead_followUpAt_idx" ON "public"."SellLead"("followUpAt");
CREATE INDEX "SellLead_isRead_idx" ON "public"."SellLead"("isRead");
CREATE INDEX "Showroom_order_idx" ON "public"."Showroom"("order");
CREATE INDEX "TestDriveBooking_followUpAt_idx" ON "public"."TestDriveBooking"("followUpAt");
CREATE INDEX "TestDriveBooking_isRead_idx" ON "public"."TestDriveBooking"("isRead");
