// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { VisitManager } from "./VisitManager";
const mocks = vi.hoisted(() => ({ api: vi.fn(), me: { id: "one", name: "순자", role: "PATIENT" } }));
vi.mock("@/lib/api", async original => ({ ...await original<typeof import("@/lib/api")>(), api: mocks.api }));
vi.mock("@/lib/useMe", () => ({ useMe: () => ({ me: mocks.me, loading: false }) }));
vi.mock("@/components/PhoneFrame", () => ({ PhoneFrame: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
beforeEach(() => { mocks.api.mockReset(); mocks.api.mockResolvedValue({ items: [], hasNext: false, nextCursor: null }); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it("방문 목록부터 보여주고 추가를 눌렀을 때만 입력을 연다", async () => {
  render(<VisitManager />); await screen.findByText("아직 등록한 방문이 없어요");
  expect(mocks.api.mock.calls.some(([path]) => new URL(path, "http://localhost").searchParams.get("includeCanceled") === "true")).toBe(true);
  expect(screen.queryByLabelText("방문 날짜")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "+ 방문 추가" }));
  expect(screen.getByLabelText("방문 날짜")).toBeTruthy();
  fireEvent.click(screen.getByText("등록 취소")); expect(screen.queryByLabelText("방문 날짜")).toBeNull();
});
it("작성한 방문을 닫기 전에 확인하고 거절하면 내용을 유지한다", async () => {
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  render(<VisitManager />); await screen.findByText("아직 등록한 방문이 없어요");
  fireEvent.click(screen.getByRole("button", { name: "+ 방문 추가" }));
  fireEvent.change(screen.getByLabelText(/병원명/), { target: { value: "서울병원" } });
  fireEvent.click(screen.getByText("등록 취소"));
  expect(confirm).toHaveBeenCalledOnce();
  expect((screen.getByLabelText(/병원명/) as HTMLInputElement).value).toBe("서울병원");
  confirm.mockReturnValue(true); fireEvent.click(screen.getByText("등록 취소"));
  expect(screen.queryByLabelText(/병원명/)).toBeNull();
});
