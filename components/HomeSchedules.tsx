"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { localDateTime, scheduleError, scheduleQuery, scheduleTypes } from "@/lib/schedules";
import { loadHomeSummary, type HomeSummary } from "@/lib/home";

export function HomeSchedules({ patientId }: { patientId?: string }) {
  const [summary, setSummary] = useState<HomeSummary | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => { setNow(new Date()); setAttempt(value => value + 1); }, 60000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    setSummary(null); setError("");
  }, [patientId]);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    loadHomeSummary(patientId, controller.signal).then(result => { if (!controller.signal.aborted) { setSummary(result); setNow(new Date(result.asOf)); } })
      .catch(caught => { if (!controller.signal.aborted) { setSummary(null); setError(scheduleError(caught)); } });
    return () => controller.abort();
  }, [patientId, attempt]);
  const upcoming = summary?.agenda.upcomingSchedules ?? [];
  const today = localDateTime(now.toISOString()).slice(0, 10);
  const remaining = upcoming.filter(item => localDateTime(item.nextOccurrenceAt!).startsWith(today));
  const visible = (remaining.length ? remaining : upcoming).slice(0, 3);
  const href = `/schedules${scheduleQuery(patientId)}`;
  return <><section className="home-panel home-agenda" aria-labelledby="home-agenda-title">
    <div className="home-section-heading"><h2 id="home-agenda-title">오늘 남은 일정</h2><Link href={href}>전체 보기 ›</Link></div>
    <p className="home-agenda-date">{new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric", weekday: "long" }).format(now)} · 한국 시간</p>
    {error ? <div role="alert"><p>{error}</p><button type="button" onClick={() => setAttempt(value => value + 1)}>일정 다시 확인</button></div> : summary === null ? <p role="status">일정을 확인하고 있어요…</p> : <>
      <p className="home-agenda-count">{(summary?.agenda.remainingTodayCount ?? 0) > 0 ? <><strong>{summary!.agenda.remainingTodayCount}개</strong>의 일정이 남아 있어요</> : "오늘 남은 일정이 없어요"}</p>
      {!remaining.length && !!visible.length && <p className="home-fine-print">다음으로 다가오는 일정이에요.</p>}
      {!!visible.length && <ul>{visible.map(item => <li key={item.scheduleId}><Link href={`/schedules/${encodeURIComponent(item.scheduleId)}${scheduleQuery(patientId)}`}>
        <span className="home-agenda-time">{new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", ...(!remaining.length ? { month: "numeric", day: "numeric" } : {}), hour: "numeric", minute: "2-digit" }).format(new Date(item.nextOccurrenceAt!))}</span>
        <span><small>{scheduleTypes[item.scheduleType]}</small><strong>{item.title}</strong></span><span aria-hidden="true">›</span>
      </Link></li>)}</ul>}
      {!visible.length && <p className="home-fine-print">직접 일정을 추가하거나 문서에서 찾은 안내를 확인해 보세요.</p>}
      <Link className="home-agenda-add" href={`/schedules/new${scheduleQuery(patientId)}`}>+ 일정 추가</Link>
    </>}
  </section>
    {summary?.personal && <section className="home-panel" aria-label="최근 건강기록">
      <div className="home-section-heading"><h2>최근 건강기록</h2><Link href="/records">전체 보기 ›</Link></div>
      {summary.personal.recentRecords.length ? <ul className="home-record-previews">{summary.personal.recentRecords.map(record => <li key={record.recordId}><p>{record.body}</p><small>{new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" }).format(new Date(record.recordedAt))} · {record.authorName}{record.proxyWritten ? " (보호자 작성)" : ""}</small></li>)}</ul> : <p>아직 작성한 건강기록이 없어요. 오늘 몸 상태부터 남겨 보세요.</p>}
      <details className="home-invite"><summary>보호자 연결용 초대 코드 보기</summary><p>함께 기록을 볼 보호자에게만 알려 주세요.</p><strong>{summary.personal.inviteCode}</strong><p><Link href="/account">보호자 연결 관리 ›</Link></p></details>
    </section>}
    {!!summary?.patients?.length && <section className="home-panel" aria-label="돌보는 분들의 오늘 일정"><h2>돌보는 분들의 오늘 일정</h2><ul>{summary.patients.map(patient => <li key={patient.patientId}><Link href={`/schedules${scheduleQuery(patient.patientId)}`}>{patient.name} 님 · 오늘 {patient.todayScheduleCount}개</Link></li>)}</ul><p className="home-fine-print">오늘 예정된 시간대 수예요. 이미 지난 시간도 포함해요.</p></section>}
  </>;
}

