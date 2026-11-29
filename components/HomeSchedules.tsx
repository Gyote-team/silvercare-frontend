"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { localDateTime, scheduleError, scheduleQuery, scheduleTypes, type Schedule, type SchedulePage } from "@/lib/schedules";

// 오래된 반복 일정이 앞 페이지에 있을 수 있어 모든 페이지를 확인한다.
export async function loadHomeSchedules(patientId: string | undefined, signal: AbortSignal) {
  const items: Schedule[] = [];
  for (let page = 0; page < 100; page++) {
    const query = new URLSearchParams({ page: String(page), size: "100" });
    if (patientId) query.set("patientId", patientId);
    const result = await api<SchedulePage>(`/api/schedules?${query}`, { signal });
    items.push(...result.items);
    if ((page + 1) * result.size >= result.totalCount) return items;
    if (!result.items.length) throw new Error("일정 목록이 변경됐어요. 다시 확인해 주세요.");
  }
  throw new Error("일정이 많아 홈에서 모두 확인하지 못했어요. 내 일정에서 확인해 주세요.");
}

export function upcomingHomeSchedules(items: Schedule[], now: Date) {
  return items.filter(item => item.status === "SCHEDULED" && item.nextOccurrenceAt && new Date(item.nextOccurrenceAt).getTime() >= now.getTime())
    .sort((a, b) => Date.parse(a.nextOccurrenceAt!) - Date.parse(b.nextOccurrenceAt!));
}

export function HomeSchedules({ patientId }: { patientId?: string }) {
  const [items, setItems] = useState<Schedule[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => { setNow(new Date()); setAttempt(value => value + 1); }, 60000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    setItems(null); setError("");
  }, [patientId]);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    loadHomeSchedules(patientId, controller.signal).then(result => { if (!controller.signal.aborted) { setItems(result); setNow(new Date()); } })
      .catch(caught => { if (!controller.signal.aborted) setError(scheduleError(caught)); });
    return () => controller.abort();
  }, [patientId, attempt]);
  const upcoming = upcomingHomeSchedules(items ?? [], now);
  const today = localDateTime(now.toISOString()).slice(0, 10);
  const remaining = upcoming.filter(item => localDateTime(item.nextOccurrenceAt!).startsWith(today));
  const visible = (remaining.length ? remaining : upcoming).slice(0, 3);
  const href = `/schedules${scheduleQuery(patientId)}`;
  return <section className="home-panel home-agenda" aria-labelledby="home-agenda-title">
    <div className="home-section-heading"><h2 id="home-agenda-title">오늘 남은 일정</h2><Link href={href}>전체 보기 ›</Link></div>
    <p className="home-agenda-date">{new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "long" }).format(now)} · 한국 시간</p>
    {error ? <div role="alert"><p>{error}</p><button type="button" onClick={() => setAttempt(value => value + 1)}>일정 다시 확인</button></div> : items === null ? <p role="status">일정을 확인하고 있어요…</p> : <>
      <p className="home-agenda-count">{remaining.length ? <><strong>{remaining.length}개</strong>의 일정이 남아 있어요</> : "오늘 남은 일정이 없어요"}</p>
      {!remaining.length && !!visible.length && <p className="home-fine-print">다음으로 다가오는 일정이에요.</p>}
      {!!visible.length && <ul>{visible.map(item => <li key={item.scheduleId}><Link href={`/schedules/${encodeURIComponent(item.scheduleId)}${scheduleQuery(patientId)}`}>
        <span className="home-agenda-time">{new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", ...(!remaining.length ? { month: "numeric", day: "numeric" } : {}), hour: "numeric", minute: "2-digit" }).format(new Date(item.nextOccurrenceAt!))}</span>
        <span><small>{scheduleTypes[item.scheduleType]}</small><strong>{item.title}</strong></span><span aria-hidden="true">›</span>
      </Link></li>)}</ul>}
      {!visible.length && <p className="home-fine-print">직접 일정을 추가하거나 문서에서 찾은 안내를 확인해 보세요.</p>}
      <Link className="home-agenda-add" href={`/schedules/new${scheduleQuery(patientId)}`}>+ 일정 추가</Link>
    </>}
  </section>;
}

