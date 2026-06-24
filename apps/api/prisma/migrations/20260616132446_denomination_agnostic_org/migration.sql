-- Convert OrgUnit.level from the SDA-specific `OrgLevel` enum to a free text key
-- (it references OrgLevelDefinition.key per tenant). The enum values ('CHURCH',
-- etc.) are already valid text, so this cast preserves existing data in place.
ALTER TABLE "OrgUnit" ALTER COLUMN "level" TYPE TEXT USING "level"::text;

-- The (tenantId, level) index is rebuilt automatically by the type change above
-- and keeps its name, so it is intentionally NOT re-created here.

-- DropEnum (now unreferenced)
DROP TYPE "OrgLevel";

-- AlterTable: per-tenant denomination + worship day
ALTER TABLE "Tenant" ADD COLUMN     "denomination" TEXT,
ADD COLUMN     "worshipDay" TEXT;

-- CreateTable: configurable org-hierarchy labels per tenant
CREATE TABLE "OrgLevelDefinition" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,

    CONSTRAINT "OrgLevelDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrgLevelDefinition_tenantId_rank_idx" ON "OrgLevelDefinition"("tenantId", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "OrgLevelDefinition_tenantId_key_key" ON "OrgLevelDefinition"("tenantId", "key");

-- AddForeignKey
ALTER TABLE "OrgLevelDefinition" ADD CONSTRAINT "OrgLevelDefinition_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
