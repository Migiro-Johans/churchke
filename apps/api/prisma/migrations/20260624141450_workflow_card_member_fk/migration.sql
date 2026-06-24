-- AddForeignKey
ALTER TABLE "WorkflowCard" ADD CONSTRAINT "WorkflowCard_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
