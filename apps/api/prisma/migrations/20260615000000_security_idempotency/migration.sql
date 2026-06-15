-- AlterTable
ALTER TABLE "User" ADD COLUMN "mfaSecret" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Contribution_tenantId_externalRef_key" ON "Contribution"("tenantId", "externalRef");
