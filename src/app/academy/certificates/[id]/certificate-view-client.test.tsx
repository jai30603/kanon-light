import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CertificateViewClient,
  CERTIFICATE_DISCLAIMER,
} from "./certificate-view-client";
import type { AcademyCertificateItem } from "@/features/academy/queries";

describe("CertificateViewClient & Print Shell Guard", () => {
  const sampleCertificate: AcademyCertificateItem = {
    id: "a1b2c3d4-1111-4111-8111-111111111111",
    referenceCode: "A1B2C3D4",
    examId: "exam-1",
    examSlug: "shonen-foundations",
    examTier: "bronze",
    versionId: "ver-1",
    examTitle: "Shonen Foundations Exam",
    attemptId: "att-1",
    holderName: "Sakura Fan",
    scorePercent: 95,
    issuedAt: new Date("2026-12-01T10:00:00Z"),
    validUntil: null,
    isValid: true,
  };

  it("renders certificate markup with honest disclaimer, reference, and zero answer-key fields", () => {
    const html = renderToStaticMarkup(
      <CertificateViewClient certificate={sampleCertificate} />
    );

    expect(html).toContain("Kanon Light Academy");
    expect(html).toContain("Sakura Fan");
    expect(html).toContain("Shonen Foundations Exam");
    expect(html).toContain("95%");
    expect(html).toContain("A1B2C3D4");
    expect(html).toContain("Valid");
    expect(html).toContain("No expiry");
    expect(html).toContain(CERTIFICATE_DISCLAIMER);
    expect(html).toContain("Print / Save as PDF");

    // No answer-key fields
    expect(html).not.toContain("correctOptionId");
    expect(html).not.toContain("correct_option_id");
    expect(html).not.toContain("explanation");
  });

  it("all touched layout shell components include print:hidden", () => {
    const shellFiles = [
      "src/components/layout/sidebar.tsx",
      "src/components/layout/header.tsx",
      "src/components/layout/mobile-tab-bar.tsx",
      "src/components/layout/footer.tsx",
    ];

    for (const relPath of shellFiles) {
      const content = fs.readFileSync(
        path.join(process.cwd(), relPath),
        "utf-8"
      );
      expect(content, `${relPath} must contain print:hidden`).toContain(
        "print:hidden"
      );
    }
  });
});
