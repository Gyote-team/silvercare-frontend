// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import HomePage from "./page";
import { HomeSchedules, loadHomeSchedules, upcomingHomeSchedules } from "@/components/HomeSchedules";
import type { Schedule } from "@/lib/schedules";
import { ApiRequestError } from "@/lib/api";
const mocks = vi.hoisted(() => ({ api: vi.fn(), me: { id: "me", name: "김순자", role: "PATIENT" } }));
vi.mock("@/lib/api", async original => ({ ...await original<typeof import("@/lib/api")>(), api: mocks.api }));
vi.mock("@/lib/useMe", () => ({ useMe: () => ({ me: mocks.me, loading: false }) }));
vi.mock("@/lib/accountHint", () => ({ rememberAccount: vi.fn() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/components/AccountMenu", () => ({ AccountMenu: () => <button>계정 메뉴</button> }));
vi.mock("@/components/NotificationMenu", () => ({ NotificationMenu: () => <button>알림</button> }));
const relation = (id: string, name: string, status = "ACTIVE") => ({ id, patientId: id, counterpartName: name, status });
const makeSchedule = (id: string, next: string, status = "SCHEDULED") => ({ scheduleId: id, title: id, nextOccurrenceAt: next, status, scheduleType: "MEDICATION" }) as Schedule;
beforeEach(() => { mocks.api.mockReset(); mocks.me = { id: "me", name: "김순자", role: "PATIENT" }; });
afterEach(() => { cleanup(); vi.useRealTimers(); });
it("보호자 없는 개인도 역할 안내와 주요 기능을 보고 개인 ID 없이 일정을 조회한다", async () => {
  mocks.api.mockImplementation((path: string) => Promise.resolve(path === "/api/care-relations" ? [] : { items: [], size: 100, totalCount: 0 }));
  render(<HomePage />);
  await screen.findByText(/보호자 없이도 건강기록과 일정을/);
  expect(screen.getByText("개인 계정")).toBeTruthy();
  expect(screen.getByRole("link", { name: /내 건강 적기/ }).getAttribute("href")).toBe("/records");
  expect(screen.getByRole("link", { name: /문서에서 찾은 건강 안내/ }).getAttribute("href")).toBe("/action-items?approvalStatus=PENDING");
  expect(screen.getAllByRole("link", { name: /병원 방문/ })).toHaveLength(2);
  expect(mocks.api.mock.calls.some(([path]) => path === "/api/schedules?page=0&size=100")).toBe(true);
});
it("보호자는 ACTIVE 개인만 선택하고 화면 이동에 대상 ID를 이어 보낸다", async () => {
  mocks.me = { id: "care", name: "김민지", role: "CAREGIVER" };
  mocks.api.mockImplementation((path: string) => Promise.resolve(path === "/api/care-relations" ? [relation("a", "순자"), relation("b", "영희"), relation("c", "해제됨", "REVOKED")] : { items: [], size: 100, totalCount: 0 }));
  render(<HomePage />);
  const picker = await screen.findByLabelText("지금 보고 있는 분");
  expect(screen.queryByText("해제됨 님")).toBeNull();
  expect(mocks.api.mock.calls.some(([path]) => path.startsWith("/api/schedules"))).toBe(false);
  fireEvent.change(picker, { target: { value: "b" } });
  await waitFor(() => expect(mocks.api.mock.calls.some(([path]) => path.includes("patientId=b"))).toBe(true));
  expect(screen.getByRole("link", { name: /건강 상태 적기/ }).getAttribute("href")).toBe("/records?patientId=b");
  expect(screen.getByRole("link", { name: /문서에서 찾은 건강 안내/ }).getAttribute("href")).toBe("/action-items?patientId=b&approvalStatus=PENDING");
  expect(screen.getByText("보호자 계정")).toBeTruthy();
});
it("대상을 바꾸면 이전 개인의 늦은 일정 응답을 표시하지 않는다", async () => {
  let finish!: (value: unknown) => void;
  mocks.api.mockImplementation((path: string) => path.includes("patientId=a") ? new Promise(resolve => { finish = resolve; }) : Promise.resolve({ items: [], size: 100, totalCount: 0 }));
  const view = render(<HomeSchedules key="a" patientId="a" />);
  view.rerender(<HomeSchedules key="b" patientId="b" />);
  await screen.findByText("오늘 남은 일정이 없어요");
  finish({ items: [makeSchedule("이전 개인의 복약", "2099-01-01T01:00:00Z")], size: 100, totalCount: 1 });
  await waitFor(() => expect(screen.queryByText("이전 개인의 복약")).toBeNull());
});
it("첫 페이지 뒤의 반복 일정도 조회하고 오류를 빈 일정으로 표시하지 않는다", async () => {
  mocks.api.mockResolvedValueOnce({ items: [makeSchedule("old", "2026-11-29T00:00:00Z")], size: 1, totalCount: 2 }).mockResolvedValueOnce({ items: [makeSchedule("next", "2026-11-29T01:00:00Z")], size: 1, totalCount: 2 });
  expect(await loadHomeSchedules(undefined, new AbortController().signal)).toHaveLength(2);
  expect(mocks.api.mock.calls[1][0]).toContain("page=1");
  mocks.api.mockRejectedValueOnce(new ApiRequestError(403, "denied"));
  render(<HomeSchedules />);
  await screen.findByRole("alert");
  expect(screen.queryByText("오늘 남은 일정이 없어요")).toBeNull();
});
it("다음 발생 일시로 정렬하고 지난 일정과 완료·취소는 제외한다", () => {
  const now = new Date("2026-11-28T15:00:00Z");
  const items = [makeSchedule("later", "2026-11-29T03:00:00Z"), makeSchedule("done", "2026-11-29T01:00:00Z", "COMPLETED"), makeSchedule("past", "2026-11-28T14:00:00Z"), makeSchedule("first", "2026-11-28T16:00:00Z"), makeSchedule("cancel", "2026-11-29T01:00:00Z", "CANCELLED")];
  expect(upcomingHomeSchedules(items, now).map(item => item.scheduleId)).toEqual(["first", "later"]);
});

it("계정 전환 완료 안내를 현재 역할에 맞게 한 번 표시한다", async () => {
  sessionStorage.setItem("silvercare:role-switch", "PATIENT");
  mocks.api.mockImplementation((path: string) => Promise.resolve(path === "/api/care-relations" ? [] : { items: [], size: 100, totalCount: 0 }));
  render(<HomePage />);
  await screen.findByText("개인 계정으로 바뀌었어요. 내 건강을 기록하는 화면이에요.");
  expect(sessionStorage.getItem("silvercare:role-switch")).toBeNull();
});
it("다른 역할의 오래된 전환 안내는 표시하지 않는다", async () => {
  sessionStorage.setItem("silvercare:role-switch", "CAREGIVER");
  mocks.api.mockImplementation((path: string) => Promise.resolve(path === "/api/care-relations" ? [] : { items: [], size: 100, totalCount: 0 }));
  render(<HomePage />); await screen.findByText(/보호자 없이도 건강기록과 일정을/);
  expect(screen.queryByText(/보호자 계정으로 바뀌었어요/)).toBeNull();
});

it("1분 주기 갱신 중에는 기존 목록을 유지하고 응답 후 새 일정으로 바꾼다", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-30T00:00:00Z"));
  let finish!: (value: unknown) => void;
  mocks.api.mockResolvedValueOnce({ items: [makeSchedule("기존 복약", "2026-11-30T01:00:00Z")], size: 100, totalCount: 1 })
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  render(<HomeSchedules patientId="a" />);
  await act(async () => {});
  expect(screen.getByText("기존 복약")).toBeTruthy();
  await act(async () => { vi.advanceTimersByTime(60000); });
  expect(mocks.api).toHaveBeenCalledTimes(2);
  expect(screen.getByText("기존 복약")).toBeTruthy();
  expect(screen.queryByText("일정을 확인하고 있어요…")).toBeNull();
  await act(async () => { finish({ items: [makeSchedule("새 복약", "2026-11-30T02:00:00Z")], size: 100, totalCount: 1 }); });
  expect(screen.getByText("새 복약")).toBeTruthy();
  expect(screen.queryByText("기존 복약")).toBeNull();
});

it("대상 변경 시에는 기존 목록을 지우고 이전 대상의 갱신 응답을 무시한다", async () => {
  vi.useFakeTimers();
  let finishOld!: (value: unknown) => void;
  let finishNew!: (value: unknown) => void;
  mocks.api.mockResolvedValueOnce({ items: [makeSchedule("이전 대상", "2099-01-01T01:00:00Z")], size: 100, totalCount: 1 })
    .mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve; }))
    .mockImplementationOnce(() => new Promise(resolve => { finishNew = resolve; }));
  const view = render(<HomeSchedules patientId="a" />);
  await act(async () => {});
  expect(screen.getByText("이전 대상")).toBeTruthy();
  await act(async () => { vi.advanceTimersByTime(60000); });
  view.rerender(<HomeSchedules patientId="b" />);
  expect(screen.queryByText("이전 대상")).toBeNull();
  expect(screen.getByText("일정을 확인하고 있어요…")).toBeTruthy();
  await act(async () => { finishOld({ items: [makeSchedule("오래된 응답", "2099-01-01T01:00:00Z")], size: 100, totalCount: 1 }); });
  expect(screen.queryByText("오래된 응답")).toBeNull();
  await act(async () => { finishNew({ items: [], size: 100, totalCount: 0 }); });
  expect(screen.getByText("오늘 남은 일정이 없어요")).toBeTruthy();
});
