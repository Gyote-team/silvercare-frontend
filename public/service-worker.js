/* 푸시에는 식별자만 포함된다. 표시·이동 전에 현재 로그인과 연결 권한을 다시 확인한다. */
async function currentNotice(data) {
  if (!data || typeof data.notificationId !== "string" || typeof data.recipientUserId !== "string") return null;
  const options = { credentials: "include", cache: "no-store" };
  const meResponse = await fetch("/api/me", options);
  if (!meResponse.ok) return null;
  const me = await meResponse.json();
  if (me.id !== data.recipientUserId) return null;
  const response = await fetch("/api/notifications", options);
  if (!response.ok) return null;
  const list = await response.json();
  return list.items.find(notice => notice.id === data.notificationId && notice.type === "MEDICATION_DUE") ?? null;
}
self.addEventListener("push", event => {
  event.waitUntil((async () => {
    try {
      const data = event.data?.json();
      const notice = await currentNotice(data);
      if (!notice || notice.readAt) return;
      await self.registration.showNotification("SilverCare 복약 알림", {
        body: "복약 시간이 되었어요. 앱에서 일정을 확인해 주세요.",
        tag: "silvercare-" + data.notificationId,
        data
      });
    } catch { /* 로그아웃·연결 해제·조회 실패 때 건강정보를 표시하지 않는다. */ }
  })());
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    let path = "/home";
    try {
      const notice = await currentNotice(event.notification.data);
      if (notice && notice.path.startsWith("/schedules/")) {
        const response = await fetch("/api/notifications/" + encodeURIComponent(notice.id) + "/read", { method: "PATCH", credentials: "include" });
        if (response.ok) path = notice.path;
      }
    } catch { /* 현재 계정 홈으로 이동한다. */ }
    const url = new URL(path, self.location.origin).href;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const client = windows.find(window => new URL(window.url).origin === self.location.origin);
    if (client) { await client.navigate(url); await client.focus(); } else await self.clients.openWindow(url);
  })());
});
