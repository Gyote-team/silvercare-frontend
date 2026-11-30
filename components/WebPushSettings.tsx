"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
type Config = { enabled: boolean; publicKey: string | null };
export function applicationServerKey(value: string) {
  const raw = atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}
export function WebPushSettings() {
  const [config, setConfig] = useState<Config | null>(null);
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const capable = window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    setSupported(capable);
    const controller = new AbortController();
    if (capable) void (async () => {
      try {
        const current = await api<Config>("/api/push/config", { signal: controller.signal });
        if (controller.signal.aborted) return;
        setConfig(current);
        const registration = await navigator.serviceWorker.getRegistration("/");
        const subscription = await registration?.pushManager.getSubscription();
        if (subscription && !controller.signal.aborted) {
          const state = await api<{ subscribed: boolean }>("/api/push/subscriptions/check", { method: "POST", body: JSON.stringify({ endpoint: subscription.endpoint }), signal: controller.signal });
          if (!controller.signal.aborted) setSubscribed(state.subscribed);
        }
      } catch { if (!controller.signal.aborted) setMessage("브라우저 알림 설정을 확인하지 못했어요. 다시 열어 주세요."); }
    })();
    return () => { alive.current = false; controller.abort(); };
  }, []);
  async function enable() {
    if (busy || !config?.enabled || !config.publicKey) return;
    setBusy(true); setMessage("");
    let created: PushSubscription | null = null;
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") { if (alive.current) setMessage("알림이 허용되지 않았어요. 브라우저의 사이트 설정에서 바꿀 수 있어요."); return; }
      await navigator.serviceWorker.register("/service-worker.js");
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) { subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: applicationServerKey(config.publicKey) }); created = subscription; }
      await api<void>("/api/push/subscriptions", { method: "POST", body: JSON.stringify(subscription.toJSON()) });
      if (alive.current) { setSubscribed(true); setMessage("이 브라우저에서 현재 계정의 복약 알림을 받아요."); }
    } catch { if (created) await created.unsubscribe().catch(() => false); if (alive.current) setMessage("브라우저 알림을 켜지 못했어요. 다시 시도해 주세요."); }
    finally { if (alive.current) setBusy(false); }
  }
  async function disable() {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const registration = await navigator.serviceWorker.getRegistration("/");
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) { await api<void>("/api/push/subscriptions", { method: "DELETE", body: JSON.stringify({ endpoint: subscription.endpoint }) }); await subscription.unsubscribe(); }
      if (alive.current) { setSubscribed(false); setMessage("이 브라우저의 복약 알림을 껐어요. 앱 안의 알림은 계속 볼 수 있어요."); }
    } catch { if (alive.current) setMessage("알림을 끄지 못했어요. 다시 시도해 주세요."); }
    finally { if (alive.current) setBusy(false); }
  }
  return <div className="notification-push-settings">
    <strong>브라우저 복약 알림</strong>
    {!supported ? <p>이 브라우저에서는 앱 안의 알림을 확인해 주세요.</p> : config && !config.enabled ? <p>브라우저 알림은 준비 중이에요. 앱 안의 알림은 볼 수 있어요.</p> : config?.enabled && <>
      <p>허용하면 화면 밖에서도 복약 시간을 알려 드려요. 계정을 바꾸면 알림을 다시 켜 주세요.</p>
      <button type="button" disabled={busy} onClick={subscribed ? disable : enable}>{busy ? "설정 중…" : subscribed ? "브라우저 알림 끄기" : "브라우저 알림 켜기"}</button>
    </>}
    {message && <p role="status">{message}</p>}
  </div>;
}
