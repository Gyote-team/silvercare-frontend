// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Page from "./page";
import { applyEasyMode } from "@/components/TextSizeSettings";
const mocks = vi.hoisted(() => ({ me: { id: "me", name: "순자", role: "PATIENT" }, api: vi.fn() }));
vi.mock("@/lib/useMe", () => ({ useMe: () => ({ me: mocks.me, loading: false }) }));
vi.mock("@/lib/api", async original => ({ ...await original<typeof import("@/lib/api")>(), api: mocks.api }));
vi.mock("@/components/PhoneFrame", () => ({ PhoneFrame: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/components/VoiceRecorder", () => ({ VoiceRecorder: ({ onBusyChange }: { onBusyChange: (busy: boolean) => void }) => <section aria-label="음성 입력"><button onClick={() => onBusyChange(true)}>녹음 시작 테스트</button></section> }));
beforeEach(() => { applyEasyMode(true); mocks.api.mockReset(); mocks.api.mockResolvedValue({ items: [], hasNext: false, nextCursor: null }); });
afterEach(() => { cleanup(); applyEasyMode(false); });
it("입력 방법을 먼저 고르고 방법을 바꿔도 글을 유지한다", async () => {
  render(<Page />); await screen.findByRole("button", { name: "✎ 직접 적기" });
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("region", { name: "음성 입력" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "✎ 직접 적기" }));
  fireEvent.change(screen.getByLabelText("오늘의 건강 상태"), { target: { value: "오늘 잘 잤어요" } });
  fireEvent.click(screen.getByRole("button", { name: "🎙 말로 남기기" }));
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "✎ 직접 적기" }));
  expect((screen.getByLabelText("오늘의 건강 상태") as HTMLTextAreaElement).value).toBe("오늘 잘 잤어요");
});
it("기본 화면에서 시작한 녹음은 쉬운 모드를 켜도 숨기지 않는다", async () => {
  applyEasyMode(false); render(<Page />); await screen.findByText("녹음 시작 테스트");
  fireEvent.click(screen.getByText("녹음 시작 테스트"));
  fireEvent(window, new Event("silvercare:display-settings"));
  applyEasyMode(true);
  await waitFor(() => expect(screen.getByRole("region", { name: "음성 입력" })).toBeTruthy());
});
