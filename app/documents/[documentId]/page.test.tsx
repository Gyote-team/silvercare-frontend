// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Page from "./page";
const mocks = vi.hoisted(() => ({ id: "one", me: { id: "me", name: "순자", role: "PATIENT" }, status: vi.fn(), detail: vi.fn() }));
vi.mock("@/lib/useMe", () => ({ useMe: () => ({ me: mocks.me, loading: false }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), useParams: () => ({ documentId: mocks.id }), useSearchParams: () => new URLSearchParams() }));
vi.mock("@/components/PhoneFrame", () => ({ PhoneFrame: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/lib/api", async original => ({ ...await original<typeof import("@/lib/api")>(), fetchAiDocumentExplanationStatus: mocks.status, fetchAiDocument: mocks.detail, fetchAiDocumentSections: vi.fn().mockResolvedValue({ sections: [] }), fetchAiDocumentCitations: vi.fn().mockResolvedValue({ citations: [] }), fetchAiDocumentFacts: vi.fn().mockResolvedValue({ items: [] }) }));
beforeEach(() => {
  mocks.id = "one"; mocks.status.mockReset(); mocks.detail.mockReset();
  mocks.status.mockResolvedValueOnce({ jobStatus: "SUCCEEDED", originalDocumentUrl: "/original" }).mockResolvedValueOnce({ jobStatus: "FAILED", originalDocumentUrl: "/original-two", progress: null });
  mocks.detail.mockResolvedValue({ title: "이전 문서 설명", documentName: "첫 문서", documentType: "UNKNOWN", createdAt: "2026-11-29T00:00:00Z", jobStatus: "SUCCEEDED", sectionCount: 0 });
});
afterEach(cleanup);
it("다른 문서가 실패 상태면 이전 문서의 설명과 근거를 남기지 않는다", async () => {
  const view = render(<Page />); await screen.findByRole("heading", { name: "이전 문서 설명" });
  mocks.id = "two"; view.rerender(<Page />);
  await screen.findByRole("heading", { name: "설명을 준비하지 못했어요" });
  expect(screen.queryByRole("heading", { name: "이전 문서 설명" })).toBeNull();
  expect(screen.getByRole("link", { name: "원문 문서 보기" }).getAttribute("href")).toBe("/original-two");
});

it("분석만 완료된 문서는 설명 대기 대신 채팅과 원문으로 연결한다", async () => {
  mocks.status.mockReset();
  mocks.status.mockResolvedValue({ jobStatus: "NOT_REQUESTED", originalDocumentUrl: "/api/documents/one/original" });
  render(<Page />);
  await screen.findByRole("heading", { name: "서류 분석이 완료됐어요" });
  expect(screen.queryByText("AI 설명 대기 중")).toBeNull();
  expect(mocks.detail).not.toHaveBeenCalled();
  expect(screen.getByRole("link", { name: "이 문서로 AI에게 질문하기" }).getAttribute("href")).toBe("/chat?documentId=one");
  expect(screen.getByRole("link", { name: "원문 문서 보기" }).getAttribute("href")).toBe("/api/documents/one/original");
});
