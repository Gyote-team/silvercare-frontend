// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { applyEasyMode } from "./TextSizeSettings";
import { ScheduleForm } from "./ScheduleForm";
import { VisitForm } from "./VisitForm";
beforeEach(() => applyEasyMode(true));
afterEach(() => { cleanup(); applyEasyMode(false); });
it("방문 추가 정보는 필요할 때 펼치고 접은 뒤에도 저장값을 유지한다", () => {
  const save = vi.fn().mockResolvedValue(undefined);
  render(<VisitForm disabled={false} onSave={save} />);
  expect(screen.queryByRole("textbox", { name: /병원명/ })).toBeNull();
  fireEvent.click(screen.getByText("병원명·메모 추가로 적기"));
  fireEvent.change(screen.getByLabelText(/병원명/), { target: { value: "서울병원" } });
  fireEvent.change(screen.getByLabelText(/방문 메모/), { target: { value: "약을 챙겨 가요" } });
  fireEvent.click(screen.getByText("추가 입력 접기"));
  fireEvent.click(screen.getByText("방문 등록하기"));
  expect(save.mock.calls[0][0]).toMatchObject({ hospitalName: "서울병원", memo: "약을 챙겨 가요" });
});
it("일정의 반복·추가 시간을 접거나 모드를 바꿔도 보존한다", () => {
  const save = vi.fn();
  render(<ScheduleForm initial={{ title: "복약", startsAt: "2026-12-01T00:00:00Z" }} lockedType="MEDICATION" allowMultiple submitLabel="저장" onSave={save} />);
  expect(screen.queryByRole("combobox", { name: "반복" })).toBeNull();
  fireEvent.click(screen.getByText("반복·복약 시간 추가 설정"));
  fireEvent.change(screen.getByLabelText("반복"), { target: { value: "DAILY" } });
  fireEvent.change(screen.getByLabelText("반복 종료일"), { target: { value: "2026-12-05" } });
  fireEvent.click(screen.getByText("+ 복약 시간 추가"));
  fireEvent.change(screen.getByLabelText("추가 복약 시간 1"), { target: { value: "18:00" } });
  fireEvent.click(screen.getByText("추가 설정 접기"));
  fireEvent.click(screen.getByText("저장"));
  expect(save).toHaveBeenCalledOnce();
  expect(save.mock.calls[0][0]).toHaveLength(2);
  expect(save.mock.calls[0][0][1]).toMatchObject({ repeatFrequency: "DAILY", repeatUntil: "2026-12-05", startsAt: "2026-12-01T09:00:00.000Z" });
});
it("기존 반복 일정은 쉬운 모드에서도 설정을 바로 보여준다", () => {
  render(<ScheduleForm initial={{ title: "복약", startsAt: "2026-12-01T00:00:00Z", repeatFrequency: "DAILY", repeatUntil: "2026-12-05" }} lockedType="MEDICATION" submitLabel="저장" onSave={vi.fn()} />);
  expect(screen.getByRole("combobox", { name: "반복" })).toBeTruthy();
  expect((screen.getByLabelText("반복 종료일") as HTMLInputElement).value).toBe("2026-12-05");
});
it("쉬운 모드에서 날짜와 시간을 따로 골라도 한국 시간으로 저장한다", () => {
  const save = vi.fn(); render(<ScheduleForm submitLabel="저장" onSave={save} />);
  fireEvent.change(screen.getByLabelText("일정 제목"), { target: { value: "병원 준비" } });
  fireEvent.change(screen.getByLabelText("시작 날짜"), { target: { value: "2026-12-01" } });
  fireEvent.change(screen.getByLabelText("시작 시간"), { target: { value: "09:30" } });
  fireEvent.click(screen.getByText("저장"));
  expect(save.mock.calls[0][0][0].startsAt).toBe("2026-12-01T00:30:00.000Z");
});
