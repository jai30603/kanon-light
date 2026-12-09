import { requireAdminPage } from "@/features/admin/require-admin-page";
import { getAdminExamsList } from "@/features/academy/queries";
import { AcademyClient } from "./academy-client";
import { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Academy Exam Management — Kanon Light Admin",
  description: "Curate, validate, and publish Academy certification exams.",
};

export default async function AdminAcademyPage() {
  await requireAdminPage();
  const exams = await getAdminExamsList();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-text text-xl font-bold sm:text-2xl">
          Academy Exam Management
        </h1>
        <p className="text-muted text-xs sm:text-sm">
          Import exam definitions via JSON, preview drafts, and publish
          immutable certification versions.
        </p>
      </div>

      <AcademyClient initialExams={exams} />
    </div>
  );
}
