import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import AcademyPage from "./page";
import ExamDetailPage from "./[slug]/page";
import AttemptPage from "./attempt/[id]/page";
import CertificatesPage from "./certificates/page";
import CertificateDetailPage from "./certificates/[id]/page";

const {
  mockGetCurrentUser,
  mockGetCachedAcademyConfigSetting,
  mockGetAcademyCatalog,
  mockGetAcademyExamDetail,
  mockGetAcademyAttemptDetail,
  mockGetOwnCertificates,
  mockGetOwnCertificate,
  mockNotFound,
  mockRedirect,
  mockDbSelect,
  mockDbExecute,
} = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockGetCachedAcademyConfigSetting: vi.fn(),
  mockGetAcademyCatalog: vi.fn(),
  mockGetAcademyExamDetail: vi.fn(),
  mockGetAcademyAttemptDetail: vi.fn(),
  mockGetOwnCertificates: vi.fn(),
  mockGetOwnCertificate: vi.fn(),
  mockNotFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
  mockRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  mockDbSelect: vi.fn(),
  mockDbExecute: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: mockNotFound,
  redirect: mockRedirect,
}));

vi.mock("@/lib/auth/get-user", () => ({
  getCurrentUser: mockGetCurrentUser,
}));

vi.mock("@/features/admin/settings-query", () => ({
  getCachedAcademyConfigSetting: mockGetCachedAcademyConfigSetting,
}));

vi.mock("@/features/academy/queries", () => ({
  getAcademyCatalog: mockGetAcademyCatalog,
  getAcademyExamDetail: mockGetAcademyExamDetail,
  getAcademyAttemptDetail: mockGetAcademyAttemptDetail,
  getOwnCertificates: mockGetOwnCertificates,
  getOwnCertificate: mockGetOwnCertificate,
}));

vi.mock("@/db", () => ({
  db: {
    select: mockDbSelect,
    execute: mockDbExecute,
  },
}));

describe("Academy Server Pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetCurrentUser.mockResolvedValue({
      user: { id: "user-1" },
      profile: { id: "user-1", username: "testuser", role: "user" },
    });
  });

  it("renders calm unavailable state and makes zero academy queries on /academy when disabled", async () => {
    mockGetCachedAcademyConfigSetting.mockResolvedValue({
      success: true,
      value: { enabled: false },
    });

    const element = await AcademyPage();
    const html = renderToStaticMarkup(element);

    expect(html).toContain("Academy isn&#x27;t available yet");
    expect(mockGetAcademyCatalog).not.toHaveBeenCalled();
    expect(mockDbSelect).not.toHaveBeenCalled();
    expect(mockDbExecute).not.toHaveBeenCalled();
  });

  it("renders calm unavailable state and makes zero academy queries on /academy/[slug] when disabled", async () => {
    mockGetCachedAcademyConfigSetting.mockResolvedValue({
      success: true,
      value: { enabled: false },
    });

    const element = await ExamDetailPage({
      params: Promise.resolve({ slug: "shonen-trivia" }),
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("Academy isn&#x27;t available yet");
    expect(mockGetAcademyExamDetail).not.toHaveBeenCalled();
    expect(mockDbSelect).not.toHaveBeenCalled();
    expect(mockDbExecute).not.toHaveBeenCalled();
  });

  it("renders calm unavailable state and makes zero academy queries on /academy/attempt/[id] when disabled", async () => {
    mockGetCachedAcademyConfigSetting.mockResolvedValue({
      success: true,
      value: { enabled: false },
    });

    const element = await AttemptPage({
      params: Promise.resolve({ id: "attempt-123" }),
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("Academy isn&#x27;t available yet");
    expect(mockGetAcademyAttemptDetail).not.toHaveBeenCalled();
    expect(mockDbSelect).not.toHaveBeenCalled();
    expect(mockDbExecute).not.toHaveBeenCalled();
  });

  it("calls notFound when enabled and attempt belongs to a different user (query returns null)", async () => {
    mockGetCachedAcademyConfigSetting.mockResolvedValue({
      success: true,
      value: { enabled: true },
    });
    mockGetAcademyAttemptDetail.mockResolvedValue(null);

    await expect(
      AttemptPage({
        params: Promise.resolve({ id: "other-users-attempt-id" }),
      })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(mockGetAcademyAttemptDetail).toHaveBeenCalledWith(
      "other-users-attempt-id",
      "user-1"
    );
    expect(mockNotFound).toHaveBeenCalledTimes(1);
  });

  it("renders calm unavailable state and makes zero academy queries on /academy/certificates when disabled", async () => {
    mockGetCachedAcademyConfigSetting.mockResolvedValue({
      success: true,
      value: { enabled: false },
    });

    const element = await CertificatesPage();
    const html = renderToStaticMarkup(element);

    expect(html).toContain("Academy isn&#x27;t available yet");
    expect(mockGetOwnCertificates).not.toHaveBeenCalled();
    expect(mockDbSelect).not.toHaveBeenCalled();
    expect(mockDbExecute).not.toHaveBeenCalled();
  });

  it("renders calm unavailable state and makes zero academy queries on /academy/certificates/[id] when disabled", async () => {
    mockGetCachedAcademyConfigSetting.mockResolvedValue({
      success: true,
      value: { enabled: false },
    });

    const element = await CertificateDetailPage({
      params: Promise.resolve({ id: "cert-123" }),
    });
    const html = renderToStaticMarkup(element);

    expect(html).toContain("Academy isn&#x27;t available yet");
    expect(mockGetOwnCertificate).not.toHaveBeenCalled();
    expect(mockDbSelect).not.toHaveBeenCalled();
    expect(mockDbExecute).not.toHaveBeenCalled();
  });

  it("calls notFound on /academy/certificates/[id] when enabled and certificate belongs to a different user (query returns null)", async () => {
    mockGetCachedAcademyConfigSetting.mockResolvedValue({
      success: true,
      value: { enabled: true },
    });
    mockGetOwnCertificate.mockResolvedValue(null);

    await expect(
      CertificateDetailPage({
        params: Promise.resolve({ id: "other-users-cert-id" }),
      })
    ).rejects.toThrow("NEXT_NOT_FOUND");

    expect(mockGetOwnCertificate).toHaveBeenCalledWith(
      "user-1",
      "other-users-cert-id"
    );
    expect(mockNotFound).toHaveBeenCalledTimes(1);
  });
});
