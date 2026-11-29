// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { AiResultStatusNotice } from "./AiResultStatusNotice";
import { aiQuestionLabel, aiResultLabel } from "@/lib/aiResultPresentation";
afterEach(cleanup);
it("근거 부족은 정상 처리된 결과로 안내하고 실패로 표시하지 않는다", () => {
  render(<AiResultStatusNotice jobStatus="SUCCEEDED" resultStatus="INSUFFICIENT" />);
  expect(screen.getByRole("status").textContent).toContain("근거 부족");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("link", { name: "문서함 확인하기 ›" })).toBeTruthy();
});
it("실행 실패가 결과 상태보다 우선하며 일부 결과와 구별된다", () => {
  render(<AiResultStatusNotice jobStatus="FAILED" resultStatus="PARTIAL" />);
  expect(screen.getByRole("alert").textContent).toContain("처리 실패");
  expect(aiResultLabel("SUCCEEDED", "PARTIAL")).toBe("일부 내용 확인");
});
it("완전한 결과에는 불필요한 경고를 붙이지 않는다", () => {
  render(<AiResultStatusNotice jobStatus="SUCCEEDED" resultStatus="COMPLETE" />);
  expect(screen.queryByRole("status")).toBeNull();
});
it("비교 유형의 구분값과 모르는 코드를 사용자에게 그대로 노출하지 않는다", () => {
  expect(aiQuestionLabel("COMPARISON")).toBe("검사 결과 비교");
  expect(aiQuestionLabel("TEST_RESULT_COMPARISON")).toBe("검사 결과 비교");
  expect(aiQuestionLabel("INTERNAL_NEW_TYPE")).toBe("건강 안내");
});
