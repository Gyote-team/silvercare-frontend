// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AccountPage from "./page";
const mocks = vi.hoisted(() => ({ api: vi.fn(), me: { id: "person", role: "PATIENT", name: "검증 개인", createdAt: "2026-12-01T00:00:00Z", loginProvider: "DEMO" } }));
vi.mock("@/lib/api", () => ({ api: mocks.api, logout: vi.fn() }));
vi.mock("@/lib/useMe", () => ({ useMe: () => ({ me: mocks.me, loading: false }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/components/PhoneFrame", () => ({ PhoneFrame: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
const request = { id: "request", status: "REQUESTED", counterpartName: "검증 보호자", canAccept: true, canReject: true, canCancel: false };
beforeEach(() => { mocks.api.mockReset(); mocks.me.role = "PATIENT"; });
afterEach(cleanup);
it("받은 요청을 계정 화면에서 수락하고 활성 연결을 보여 준다", async () => {
  mocks.api.mockResolvedValueOnce([request]).mockResolvedValueOnce([{ ...request, status: "ACTIVE", acceptedAt: "2026-12-02T00:00:00Z", canAccept: false, canReject: false }]);
  render(<AccountPage />);
  fireEvent.click(await screen.findByRole("button", { name: "연결 수락" }));
  await screen.findByText("연결 요청을 수락했습니다.");
  expect(mocks.api).toHaveBeenCalledWith("/api/care-relations/request/accept", { method: "POST" });
  expect(screen.queryByRole("button", { name: "연결 수락" })).toBeNull();
  expect(screen.getByText("검증 보호자")).toBeTruthy();
});
it("보낸 요청에는 수락 대신 취소를 제공하고 DELETE 계약을 사용한다", async () => {
  mocks.me.role = "CAREGIVER";
  mocks.api.mockResolvedValueOnce([{ ...request, canAccept: false, canReject: false, canCancel: true }]).mockResolvedValueOnce([]);
  render(<AccountPage />);
  const cancel = await screen.findByRole("button", { name: "요청 취소" });
  expect(screen.queryByRole("button", { name: "연결 수락" })).toBeNull();
  fireEvent.click(cancel);
  await screen.findByText("연결 요청을 취소했습니다.");
  expect(mocks.api).toHaveBeenCalledWith("/api/care-relations/request/request", { method: "DELETE" });
});
it("거절 저장에 실패하면 최신 요청을 다시 조회하고 재시도할 수 있다", async () => {
  mocks.api.mockResolvedValueOnce([request]).mockRejectedValueOnce(new Error("conflict")).mockResolvedValueOnce([request]);
  render(<AccountPage />);
  fireEvent.click(await screen.findByRole("button", { name: "연결 거절" }));
  await screen.findByText(/요청을 처리하지 못했어요/);
  await waitFor(() => expect(screen.getByRole("button", { name: "연결 거절" }).hasAttribute("disabled")).toBe(false));
  expect(mocks.api).toHaveBeenCalledWith("/api/care-relations/request/reject", { method: "POST" });
  expect(mocks.api).toHaveBeenCalledTimes(3);
});
it("목록 조회 실패를 연결 없음으로 숨기지 않고 다시 불러온다", async () => {
  mocks.api.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce([request]);
  render(<AccountPage />);
  fireEvent.click(await screen.findByRole("button", { name: "연결 목록 다시 불러오기" }));
  await screen.findByRole("button", { name: "연결 수락" });
  expect(screen.queryByRole("alert")).toBeNull();
});
