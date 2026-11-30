// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import HomePage from "./page";
import { HomeSchedules } from "@/components/HomeSchedules";
import { loadHomeSummary } from "@/lib/home";
import { ApiRequestError } from "@/lib/api";
const mocks = vi.hoisted(() => ({ api: vi.fn(), me: { id: "me", name: "김순자", role: "PATIENT" } }));
vi.mock("@/lib/api", async original => ({ ...await original<typeof import("@/lib/api")>(), api: mocks.api }));
vi.mock("@/lib/useMe", () => ({ useMe: () => ({ me: mocks.me, loading: false }) }));
vi.mock("@/lib/accountHint", () => ({ rememberAccount: vi.fn() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/components/AccountMenu", () => ({ AccountMenu: () => <button>계정 메뉴</button> }));
vi.mock("@/components/NotificationMenu", () => ({ NotificationMenu: () => <button>알림</button> }));
const relation = (id: string, name: string, status = "ACTIVE") => ({ id, patientId: id, counterpartName: name, status });
const agenda = (id = "a", title = "복약 일정") => ({ patientId: id, name: id === "a" ? "순자" : "영희", todayScheduleCount: 7, remainingTodayCount: 5, upcomingSchedules: [{ scheduleId: id + "-schedule", title, scheduleType: "MEDICATION", nextOccurrenceAt: "2026-11-30T05:00:00Z" }] });
const personal = () => ({ asOf: "2026-11-30T00:00:00Z", agenda: agenda(), inviteCode: "TEST123", recentRecords: [{ recordId: "r", body: "오늘 몸 상태 기록", authorName: "김순자", recordedAt: "2026-11-30T00:00:00Z", proxyWritten: false }] });
const care = () => ({ asOf: "2026-11-30T00:00:00Z", patients: [agenda("a"), agenda("b")], connectionRequired: false });
beforeEach(() => { mocks.api.mockReset(); mocks.me = { id: "me", name: "김순자", role: "PATIENT" }; sessionStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });
it("보호자 없는 개인은 홈 요약 한 번으로 기록·초대 코드·남은 일정 수를 표시한다", async () => {
  mocks.api.mockImplementation((path: string) => Promise.resolve(path === "/api/care-relations" ? [] : personal()));
  render(<HomePage />);
  await screen.findByText("오늘 몸 상태 기록");
  expect(screen.getByText("5개")).toBeTruthy();
  expect(screen.getByText("TEST123")).toBeTruthy();
  expect(screen.getByText(/보호자 없이도 건강기록과 일정을/)).toBeTruthy();
  expect(mocks.api.mock.calls.some(([path]) => path === "/api/home/patient")).toBe(true);
  expect(mocks.api.mock.calls.some(([path]) => path.startsWith("/api/schedules"))).toBe(false);
});
it("보호자는 ACTIVE 개인만 고르고 대상별 링크와 오늘 전체 일정 수를 본다", async () => {
  mocks.me = { id: "care", name: "김민지", role: "CAREGIVER" };
  mocks.api.mockImplementation((path: string) => Promise.resolve(path === "/api/care-relations" ? [relation("a", "순자"), relation("b", "영희"), relation("c", "해제됨", "REVOKED")] : care()));
  render(<HomePage />);
  const picker = await screen.findByLabelText("지금 보고 있는 분");
  expect(screen.queryByText("해제됨 님")).toBeNull();
  fireEvent.change(picker, { target: { value: "b" } });
  await screen.findByText("영희 님 · 오늘 7개");
  expect(screen.getByRole("link", { name: /건강 상태 적기/ }).getAttribute("href")).toBe("/records?patientId=b");
  expect(screen.queryByText("TEST123")).toBeNull();
});
it("연결 개인이 없는 보호자는 연결 안내를 보고 개인 홈을 호출하지 않는다", async () => {
  mocks.me = { id: "care", name: "김민지", role: "CAREGIVER" }; mocks.api.mockResolvedValue([]);
  render(<HomePage />);
  await screen.findByText(/연결된 분이 없어요/);
  expect(mocks.api.mock.calls.some(([path]) => path.startsWith("/api/home"))).toBe(false);
});
it("새 요약의 권한 범위에서 빠진 대상은 빈 데이터 대신 권한 오류를 표시한다", async () => {
  mocks.api.mockResolvedValueOnce({ ...care(), patients: [] });
  await expect(loadHomeSummary("removed", new AbortController().signal)).rejects.toBeInstanceOf(ApiRequestError);
});
it("주기 갱신 중 목록을 유지하고 새 응답 뒤 교체한다", async () => {
  vi.useFakeTimers();
  let finish!: (value: unknown) => void;
  mocks.api.mockResolvedValueOnce(personal()).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  render(<HomeSchedules />); await act(async () => {});
  await act(async () => { vi.advanceTimersByTime(60000); });
  expect(screen.getByText("복약 일정")).toBeTruthy();
  expect(screen.queryByText("일정을 확인하고 있어요…")).toBeNull();
  await act(async () => { finish({ ...personal(), agenda: agenda("a", "새 일정") }); });
  expect(screen.getByText("새 일정")).toBeTruthy();
  expect(screen.queryByText("복약 일정")).toBeNull();
});
it("대상 변경은 이전 목록을 제거하고 이전 대상의 늦은 응답을 무시한다", async () => {
  let finish!: (value: unknown) => void;
  mocks.api.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce(care());
  const view = render(<HomeSchedules patientId="a" />);
  view.rerender(<HomeSchedules patientId="b" />);
  await screen.findByText("영희 님 · 오늘 7개");
  await act(async () => { finish({ ...care(), patients: [agenda("a", "늦은 응답")] }); });
  expect(screen.queryByText("늦은 응답")).toBeNull();
});
it("갱신 실패 시 기록·초대 코드·일정을 지우고 재조회 후 복구한다", async () => {
  vi.useFakeTimers();
  mocks.api.mockResolvedValueOnce(personal()).mockRejectedValueOnce(new ApiRequestError(403, "denied")).mockResolvedValueOnce(personal());
  render(<HomeSchedules />); await act(async () => {});
  await act(async () => { vi.advanceTimersByTime(60000); });
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(screen.queryByText("TEST123")).toBeNull();
  expect(screen.queryByText("오늘 몸 상태 기록")).toBeNull();
  fireEvent.click(screen.getByText("일정 다시 확인"));await act(async () => {});
  expect(screen.getByText("오늘 몸 상태 기록")).toBeTruthy();
});
it("계정 전환 완료 안내를 현재 역할에 맞게 한 번 표시한다", async () => {
  sessionStorage.setItem("silvercare:role-switch", "PATIENT");
  mocks.api.mockImplementation((path: string) => Promise.resolve(path === "/api/care-relations" ? [] : personal()));
  render(<HomePage />);
  await screen.findByText("개인 계정으로 바뀌었어요. 내 건강을 기록하는 화면이에요.");
  expect(sessionStorage.getItem("silvercare:role-switch")).toBeNull();
});
it("빈 기록과 빈 일정은 오류 대신 시작 안내를 표시한다", async () => {
  mocks.api.mockResolvedValue({ ...personal(), recentRecords: [], agenda: { ...agenda(), upcomingSchedules: [], remainingTodayCount: 0 } });
  render(<HomeSchedules />);
  await screen.findByText("오늘 남은 일정이 없어요");
  expect(screen.getByText(/아직 작성한 건강기록이 없어요/)).toBeTruthy();
  expect(screen.queryByRole("alert")).toBeNull();
});
