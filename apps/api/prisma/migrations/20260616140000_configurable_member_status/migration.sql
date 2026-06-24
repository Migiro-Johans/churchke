-- Generalize Member.status from the SDA-flavoured `MemberStatus` enum to a free
-- text key (it references MemberStatusDefinition.key per tenant). Existing enum
-- values ('ACTIVE', etc.) are valid text, so this preserves data in place.
ALTER TABLE "Member" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "Member" ALTER COLUMN "status" TYPE TEXT USING "status"::text;
ALTER TABLE "Member" ALTER COLUMN "status" SET DEFAULT 'ACTIVE';

-- The (tenantId, status) index is rebuilt automatically by the type change and
-- keeps its name, so it is intentionally NOT re-created here.

-- DropEnum (now unreferenced)
DROP TYPE "MemberStatus";

-- CreateTable: configurable membership statuses per tenant
CREATE TABLE "MemberStatusDefinition" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "color" TEXT NOT NULL DEFAULT 'default',
    "countsAsActive" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "MemberStatusDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MemberStatusDefinition_tenantId_rank_idx" ON "MemberStatusDefinition"("tenantId", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "MemberStatusDefinition_tenantId_key_key" ON "MemberStatusDefinition"("tenantId", "key");

-- AddForeignKey
ALTER TABLE "MemberStatusDefinition" ADD CONSTRAINT "MemberStatusDefinition_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
