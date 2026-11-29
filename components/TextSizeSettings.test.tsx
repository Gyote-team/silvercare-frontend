// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { applyTextSize, applyEasyMode, readEasyMode, EASY_MODE_KEY, readTextSize, TextSizeSettings, TextSizeSync, TEXT_SIZE_KEY } from "./TextSizeSettings";
beforeEach(() => {
  localStorage.clear(); delete document.documentElement.dataset.textSize; delete document.documentElement.dataset.easyMode;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute("open"); };
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); delete document.documentElement.dataset.textSize; delete document.documentElement.dataset.easyMode; });
it("글씨 크기를 선택하면 즉시 적용하고 저장하며 다시 열어도 유지한다", () => {
  render(<TextSizeSettings />);
  fireEvent.click(screen.getByRole("button", { name: /화면 설정, 글씨/ }));
  fireEvent.click(screen.getByRole("radio", { name: "더 크게" }));
  expect(document.documentElement.dataset.textSize).toBe("extra");
  expect(localStorage.getItem(TEXT_SIZE_KEY)).toBe("extra");
  fireEvent.click(screen.getByText("설정 완료"));
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /화면 설정, 글씨 더 크게/ }));
  expect((screen.getByRole("radio", { name: "더 크게" }) as HTMLInputElement).checked).toBe(true);
});
it("새 화면을 열면 저장한 설정을 복원하고 다른 탭의 변경도 반영한다", () => {
  localStorage.setItem(TEXT_SIZE_KEY, "large");
  render(<><TextSizeSync /><TextSizeSettings /></>);
  expect(document.documentElement.dataset.textSize).toBe("large");
  localStorage.setItem(TEXT_SIZE_KEY, "normal");
  fireEvent(window, new StorageEvent("storage", { key: TEXT_SIZE_KEY, newValue: "normal" }));
  expect(document.documentElement.dataset.textSize).toBe("normal");
});
it("잘못된 저장값은 기본으로 되돌리고 저장이 막혀도 현재 화면에는 적용한다", () => {
  localStorage.setItem(TEXT_SIZE_KEY, "invalid"); expect(readTextSize()).toBe("normal");
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
  expect(() => applyTextSize("extra")).not.toThrow();
  expect(document.documentElement.dataset.textSize).toBe("extra");
});
it("쉬운 모드를 켜고 꺼도 글씨 크기는 그대로 유지한다", () => {
  applyTextSize("extra"); render(<TextSizeSettings />);
  fireEvent.click(screen.getByRole("button", { name: /화면 설정/ }));
  const toggle = screen.getByRole("switch", { name: /쉬운 모드/ });
  fireEvent.click(toggle);
  expect(document.documentElement.dataset.easyMode).toBe("true");
  expect(document.documentElement.dataset.textSize).toBe("extra");
  expect(localStorage.getItem(EASY_MODE_KEY)).toBe("true");
  fireEvent.click(toggle);
  expect(document.documentElement.dataset.easyMode).toBe("false");
  expect(document.documentElement.dataset.textSize).toBe("extra");
});
it("쉬운 모드도 새 화면과 다른 탭에서 복원하고 잘못된 값은 끈다", () => {
  localStorage.setItem(EASY_MODE_KEY, "true");
  render(<><TextSizeSync /><TextSizeSettings /></>);
  expect(document.documentElement.dataset.easyMode).toBe("true");
  localStorage.setItem(EASY_MODE_KEY, "invalid");
  fireEvent(window, new StorageEvent("storage", { key: EASY_MODE_KEY }));
  expect(document.documentElement.dataset.easyMode).toBe("false");
  expect(readEasyMode()).toBe(false);
});
it("저장이 제한돼도 쉬운 모드는 현재 화면에 적용한다", () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
  expect(() => applyEasyMode(true)).not.toThrow();
  expect(document.documentElement.dataset.easyMode).toBe("true");
});
