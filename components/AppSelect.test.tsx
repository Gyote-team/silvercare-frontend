// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppSelect } from "./AppSelect";
beforeEach(() => { Element.prototype.scrollIntoView = vi.fn(); });
afterEach(cleanup);
function Example({ disabled = false }: { disabled?: boolean }) {
  const [value, setValue] = useState("a");
  return <><label htmlFor="person">돌보는 분</label><AppSelect id="person" value={value} disabled={disabled} onChange={event => setValue(event.target.value)}><option value="a">김순자</option><option value="x" disabled>선택 불가</option><option value="b">이영희</option></AppSelect><output>{value}</output></>;
}
it("공통 목록에서 선택하면 기존 change 이벤트와 선택값을 갱신한다", () => {
  render(<Example />); fireEvent.pointerDown(screen.getByLabelText("돌보는 분"));
  const list = screen.getByRole("listbox");
  fireEvent.click(within(list).getByRole("option", { name: "이영희" }));
  expect((screen.getByLabelText("돌보는 분") as HTMLSelectElement).value).toBe("b");
  expect(screen.getByText("b")).toBeTruthy(); expect(screen.queryByRole("listbox")).toBeNull();
});
it("키보드로 비활성 항목을 건너뛰고 선택하며 Escape로 닫는다", () => {
  render(<Example />); const select = screen.getByLabelText("돌보는 분");
  fireEvent.keyDown(select, { key: "ArrowDown" }); fireEvent.keyDown(select, { key: "ArrowDown" }); fireEvent.keyDown(select, { key: "Enter" });
  expect((select as HTMLSelectElement).value).toBe("b");
  fireEvent.keyDown(select, { key: " " }); fireEvent.keyDown(select, { key: "Escape" });
  expect(screen.queryByRole("listbox")).toBeNull();
});
it("선택하지 않고 바깥을 누르면 값은 유지하고 목록만 닫는다", () => {
  render(<Example />); fireEvent.pointerDown(screen.getByLabelText("돌보는 분")); fireEvent.pointerDown(document.body);
  expect(screen.queryByRole("listbox")).toBeNull(); expect((screen.getByLabelText("돌보는 분") as HTMLSelectElement).value).toBe("a");
});
it("비활성 선택창은 목록을 열지 않는다", () => {
  render(<Example disabled />); fireEvent.pointerDown(screen.getByLabelText("돌보는 분")); expect(screen.queryByRole("listbox")).toBeNull();
});
it("부모가 같은 선택지를 다시 렌더링해도 열린 목록을 유지한다", () => {
  const view = render(<Example />); fireEvent.pointerDown(screen.getByLabelText("돌보는 분"));
  view.rerender(<Example />);
  expect(screen.getByRole("listbox")).toBeTruthy();
});
it("자동 스크롤이 발생해도 화면 안의 선택 목록은 유지한다", () => {
  render(<Example />); const select = screen.getByLabelText("돌보는 분");
  vi.spyOn(select, "getBoundingClientRect").mockReturnValue({ top: 100, bottom: 150, left: 20, right: 220, width: 200, height: 50, x: 20, y: 100, toJSON: () => ({}) });
  fireEvent.pointerDown(select); fireEvent.scroll(window);
  expect(screen.getByRole("listbox")).toBeTruthy();
});
