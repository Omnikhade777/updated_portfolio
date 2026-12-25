-- AlterTable
ALTER TABLE "Experience" ADD COLUMN     "caseStudyId" TEXT,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'professional';

-- AddForeignKey
ALTER TABLE "Experience" ADD CONSTRAINT "Experience_caseStudyId_fkey" FOREIGN KEY ("caseStudyId") REFERENCES "CaseStudy"("id") ON DELETE SET NULL ON UPDATE CASCADE;
