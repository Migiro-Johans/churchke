-- AlterTable: trace which recurring gift generated a contribution
ALTER TABLE "Contribution" ADD COLUMN "recurringGiftId" TEXT;

-- CreateTable
CREATE TABLE "RecurringGift" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "fundId" TEXT NOT NULL,
    "amount" DECIMAL(65,30) NOT NULL,
    "channel" "ContributionChannel" NOT NULL DEFAULT 'ONLINE',
    "frequency" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "startDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nextRunDate" TIMESTAMP(3) NOT NULL,
    "lastRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringGift_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RecurringGift_tenantId_status_idx" ON "RecurringGift"("tenantId", "status");

-- CreateIndex
CREATE INDEX "RecurringGift_status_nextRunDate_idx" ON "RecurringGift"("status", "nextRunDate");

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_recurringGiftId_fkey" FOREIGN KEY ("recurringGiftId") REFERENCES "RecurringGift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringGift" ADD CONSTRAINT "RecurringGift_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringGift" ADD CONSTRAINT "RecurringGift_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringGift" ADD CONSTRAINT "RecurringGift_fundId_fkey" FOREIGN KEY ("fundId") REFERENCES "Fund"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
