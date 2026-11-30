// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
const source = readFileSync(new URL("../public/service-worker.js", import.meta.url), "utf8");
function worker(me = "person", items: any[] = [{ id: "notice", type: "MEDICATION_DUE", path: "/schedules/s" }]) {
    const events: Record<string, (event: any) => void> = {};
    const show = vi.fn();
    const open = vi.fn();
    const fetch = vi.fn((path: string) => Promise.resolve({ ok: true, json: () => Promise.resolve(path === "/api/me" ? { id: me } : { items }) }));
    const self = { addEventListener: (name: string, listener: (event: any) => void) => events[name] = listener, registration: { showNotification: show }, location: { origin: "https://silvercare.test" }, clients: { matchAll: async () => [], openWindow: open } };
    runInNewContext(source, { self, fetch, URL, encodeURIComponent });
    return { events, show, fetch, open };
}
it("현재 역할과 권한이 맞을 때만 일반 문구와 같은 회차 태그를 표시한다", async () => { const w = worker(); let task!: Promise<void>; w.events.push({ data: { json: () => ({ notificationId: "notice", recipientUserId: "person" }) }, waitUntil: (p: Promise<void>) => task = p }); await task; expect(w.show).toHaveBeenCalledWith("SilverCare 복약 알림", expect.objectContaining({ tag: "silvercare-notice", body: "복약 시간이 되었어요. 앱에서 일정을 확인해 주세요." })); });
it("계정 전환 후 다른 역할의 푸시는 표시하지 않는다", async () => { const w = worker("other-role"); let task!: Promise<void>; w.events.push({ data: { json: () => ({ notificationId: "notice", recipientUserId: "person" }) }, waitUntil: (p: Promise<void>) => task = p }); await task; expect(w.show).not.toHaveBeenCalled(); expect(w.fetch).toHaveBeenCalledTimes(1); });
it("연결이 해제돼 목록에서 사라진 알림은 표시하지 않는다", async () => { const w = worker("person", []); let task!: Promise<void>; w.events.push({ data: { json: () => ({ notificationId: "notice", recipientUserId: "person" }) }, waitUntil: (p: Promise<void>) => task = p }); await task; expect(w.show).not.toHaveBeenCalled(); });
it("클릭 때 현재 권한을 다시 확인하고 외부 경로를 열지 않는다", async () => { const w = worker("person", [{ id: "notice", type: "MEDICATION_DUE", path: "https://other.test" }]); let task!: Promise<void>; w.events.notificationclick({ notification: { data: { notificationId: "notice", recipientUserId: "person" }, close: vi.fn() }, waitUntil: (p: Promise<void>) => task = p }); await task; expect(w.open).toHaveBeenCalledWith("https://silvercare.test/home"); });
it("이미 읽은 알림은 지연 푸시가 도착해도 다시 표시하지 않는다", async () => { const w = worker("person", [{ id: "notice", type: "MEDICATION_DUE", readAt: "2026-11-30T01:00:00Z", path: "/schedules/s" }]); let task!: Promise<void>; w.events.push({ data: { json: () => ({ notificationId: "notice", recipientUserId: "person" }) }, waitUntil: (p: Promise<void>) => task = p }); await task; expect(w.show).not.toHaveBeenCalled(); });
