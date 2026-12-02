import { beforeEach, expect, it, vi } from "vitest";
import { fetchVisitPage, type Visit, visitListPath } from "./visits";
const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock("@/lib/api", () => ({ api, ApiRequestError: class extends Error {} }));
const visit = (visitId: string, visitStatus: Visit["visitStatus"]) => ({ visitId, visitStatus } as Visit);
beforeEach(() => api.mockReset());
it("서버가 지원하는 취소 포함 조건만 전달하고 전체 상태를 보존한다", async () => {
  api.mockResolvedValue({ items: [visit("done", "DONE"), visit("canceled", "CANCELED")], hasNext: false, nextCursor: null });
  expect((await fetchVisitPage("patient", "ALL")).items).toHaveLength(2);
  expect(visitListPath("patient", "CANCELED")).not.toContain("visitStatus");
  expect(api.mock.calls[0][0]).toContain("includeCanceled=true");
});
it("첫 페이지에 일치 항목이 없으면 다음 페이지의 해당 상태를 찾는다", async () => {
  api.mockResolvedValueOnce({ items: [visit("done", "DONE")], hasNext: true, nextCursor: "next" });
  api.mockResolvedValueOnce({ items: [visit("scheduled", "SCHEDULED"), visit("canceled", "CANCELED")], hasNext: false, nextCursor: null });
  expect((await fetchVisitPage("patient", "CANCELED")).items.map(v => v.visitId)).toEqual(["canceled"]);
  expect(api.mock.calls[1][0]).toContain("cursor=next");
});
it("빈 페이지의 커서가 반복되면 요청을 무한 반복하지 않는다", async () => {
  api.mockResolvedValue({ items: [], hasNext: true, nextCursor: "repeated" });
  await expect(fetchVisitPage(undefined, "DONE", "repeated")).rejects.toThrow("다음 페이지");
  expect(api).toHaveBeenCalledOnce();
});
