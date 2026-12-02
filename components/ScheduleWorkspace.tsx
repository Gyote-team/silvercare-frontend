"use client";
import { AppSelect } from "@/components/AppSelect";
import { EmptyState } from "@/components/EmptyState";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PhoneFrame } from "./PhoneFrame";
import { useMe } from "@/lib/useMe";
import { api, type CareRelation, type Me } from "@/lib/api";
import { displayScheduleTime, fetchSchedules, scheduleError, scheduleQuery, scheduleStatuses, scheduleTypes, type SchedulePage } from "@/lib/schedules";
import "@/app/action-items/action-items.css";

export function ScheduleList({ patientId, range = {} }: { patientId?: string; range?: { from?: string; to?: string } }) {
  const router = useRouter();
  const [from, setFrom] = useState(range.from ?? "");
  const [to, setTo] = useState(range.to ?? "");
  const [rangeError, setRangeError] = useState("");
  const [result, setResult] = useState<SchedulePage | null>(null);
  const [page, setPage] = useState(0);
  const [positions, setPositions] = useState<(string | undefined)[]>([undefined]);
  const cursor = positions[page];
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setBusy(true); setError(""); setResult(null);
    fetchSchedules(patientId, cursor, controller.signal, range).then(value => { if (!controller.signal.aborted) setResult(value); })
      .catch(caught => { if (!controller.signal.aborted) setError(scheduleError(caught)); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [patientId, cursor, attempt, range.from, range.to]);
  return <>
    <form className="schedule-period-filter candidate-card" aria-label="일정 기간 검색" onSubmit={event => { event.preventDefault(); if (from && to && from > to) { setRangeError("종료 날짜는 시작 날짜와 같거나 이후여야 해요."); return; } setRangeError(""); router.push(`/schedules${scheduleQuery(patientId, { from, to })}`); }}>
      <h2>언제 일정을 볼까요?</h2>
      <p className="candidate-meta">선택한 날짜를 포함해 찾아요. 기간 안에 반복되는 복약 일정도 보여요.</p>
      <div className="schedule-period-dates"><label>조회 시작일<input type="date" value={from} min="2000-01-01" max={to || "2100-12-31"} onChange={e => setFrom(e.target.value)} /></label><label>조회 종료일<input type="date" value={to} min={from || "2000-01-01"} max="2100-12-31" onChange={e => setTo(e.target.value)} /></label></div>
      <div className="schedule-period-buttons"><button className="candidate-button schedule-primary" type="submit">기간으로 찾기</button><button className="candidate-button" type="button" disabled={!from && !to && !range.from && !range.to} onClick={() => { setFrom(""); setTo(""); setRangeError(""); router.push(`/schedules${scheduleQuery(patientId)}`); }}>기간 지우기</button></div>
      {rangeError && <p role="alert">{rangeError}</p>}
      {(range.from || range.to) && <p className="candidate-notice">{range.from || "처음"}부터 {range.to || "마지막"}까지 · 일정 시작일 순서</p>}
    </form>
    <Link className="candidate-button schedule-primary" href={`/schedules/new${scheduleQuery(patientId, range)}`}>+ 새 일정 등록</Link>
    {busy && <p role="status">일정을 불러오는 중…</p>}
    {error && <div className="candidate-card" role="alert"><p>{error}</p><button className="candidate-button" onClick={() => setAttempt(value => value + 1)}>다시 불러오기</button></div>}
    {result && !result.items.length && <EmptyState kind="schedule" title={result.hasMore ? "조건에 맞는 일정을 이어서 찾아볼까요?" : page ? "이 페이지에는 일정이 없어요" : range.from || range.to ? "선택한 기간의 일정이 없어요" : "등록된 일정이 없어요"} description={result.hasMore ? "아직 찾기가 끝나지 않았어요. 아래 ‘계속 찾기’를 누르면 이어서 확인할 수 있어요." : "약 먹을 시간이나 다음 진료일을 등록해 보세요. 등록한 일정은 홈에서도 확인할 수 있어요."}>{!result.hasMore && <Link className="btn-primary" href={`/schedules/new${scheduleQuery(patientId, range)}`}>일정 등록하기</Link>}</EmptyState>}
    <ul className="candidate-list">{result?.items.map(item => <li key={item.scheduleId}><Link className={`candidate-card candidate-link${item.status === "CANCELLED" ? " is-canceled" : ""}`} href={`/schedules/${encodeURIComponent(item.scheduleId)}${scheduleQuery(patientId, range)}`}>
      <div className="candidate-tags"><span className={`candidate-status ${item.status === "COMPLETED" ? "approved" : item.status === "CANCELLED" ? "canceled" : "pending"}`}>{scheduleStatuses[item.status]}</span><span>{scheduleTypes[item.scheduleType]}</span></div>
      <h2>{item.title}<span aria-hidden="true">›</span></h2><p>{displayScheduleTime(item.startsAt)}</p>
      {item.repeatFrequency !== "NONE" && <p className="candidate-meta">{item.repeatInterval}{item.repeatFrequency === "DAILY" ? "일" : "주"} 간격 · {item.repeatUntil}까지<br />{item.nextOccurrenceAt ? `다음 일정 · ${displayScheduleTime(item.nextOccurrenceAt)}` : "예정된 반복 일정 없음"}</p>}
      <p className="candidate-source-name">{item.actionItemId ? "후보를 승인해 등록한 일정" : "직접 등록한 일정"}</p>
    </Link></li>)}</ul>
    {result && (page > 0 || result.hasMore) && <div className="schedule-toolbar"><button className="candidate-button" disabled={page === 0 || busy} onClick={() => setPage(value => value - 1)}>이전</button><span>{page + 1}번째 결과</span><button className="candidate-button" disabled={!result.hasMore || !result.nextCursor || busy} onClick={() => { if (!result.nextCursor) return; setPositions(previous => [...previous.slice(0, page + 1), result.nextCursor!]); setPage(page + 1); }}>{result.hasMore && !result.items.length ? "계속 찾기" : "다음"}</button></div>}
  </>;
}
function Scope({ me }: { me: Me }) {
  const params = useSearchParams(); const router = useRouter();
  const [targets, setTargets] = useState<CareRelation[] | null>(null); const [error, setError] = useState(""); const [attempt, setAttempt] = useState(0);
  const range = { from: params.get("from") ?? "", to: params.get("to") ?? "" };
  const care = me.role === "CAREGIVER";
  const target = care ? params.get("patientId") ?? (targets?.length === 1 ? targets[0].patientId : "") : undefined;
  useEffect(() => {
    if (!care) return; const controller = new AbortController(); setTargets(null); setError("");
    api<CareRelation[]>("/api/care-relations", { signal: controller.signal }).then(rows => { if (!controller.signal.aborted) setTargets(rows.filter(row => row.status === "ACTIVE")); })
      .catch(caught => { if (!controller.signal.aborted) setError(scheduleError(caught)); });
    return () => controller.abort();
  }, [care, attempt]);
  const allowed = me.role === "PATIENT" || (care && targets?.some(row => row.patientId === target));
  return <>{care && <section className="candidate-card"><label htmlFor="schedule-patient">일정을 확인할 개인</label>
    {targets && <AppSelect id="schedule-patient" disabled={!targets.length} value={target} onChange={e => router.replace(`/schedules${scheduleQuery(e.target.value, range)}`)}><option value="">{targets.length ? "개인을 선택해 주세요" : "연결된 개인이 없습니다"}</option>{targets.map(row => <option key={row.id} value={row.patientId}>{row.counterpartName}</option>)}</AppSelect>}
    {!targets && !error && <p role="status">연결 확인 중…</p>}{error && <div role="alert"><p>{error}</p><button className="candidate-button" onClick={() => setAttempt(v => v + 1)}>연결 다시 확인</button></div>}
    {!!targets?.length && !allowed && <p>현재 연결된 개인을 선택해 주세요.</p>}
  </section>}{targets?.length === 0 && <EmptyState kind="connection" title="일정을 함께 관리할 분을 연결해 주세요" description="개인과 연결하면 복약 시간과 진료 일정을 함께 확인하고 등록할 수 있어요."><Link className="btn-primary" href="/account">개인 연결 관리</Link></EmptyState>}{allowed && <ScheduleList key={`${me.id}:${me.role}:${target ?? "self"}:${range.from}:${range.to}`} patientId={target || undefined} range={range} />}</>;
}
function Body() {
  const { me, loading } = useMe();
  return <PhoneFrame tab="home" userName={me?.name} userRole={me?.role} scrollClassName="candidate-screen"><Link className="candidate-back" href="/home">‹ 홈으로</Link><header className="candidate-heading"><span>확인하고 등록한 나의 계획</span><h1>내 일정</h1><p>후보에서 승인한 일정과 직접 등록한 일정을 함께 관리해요.<br />복약 반복은 시간대별로 확인할 수 있어요.</p></header><Link className="candidate-button" href="/action-items">확인할 안내 보기 ›</Link>
    {loading ? <p role="status">불러오는 중…</p> : me ? <Scope key={`${me.id}:${me.role}`} me={me} /> : <p role="alert">계정을 확인하지 못했어요. <Link href="/login">다시 로그인</Link></p>}
  </PhoneFrame>;
}
export function ScheduleWorkspace() { return <Suspense><Body /></Suspense>; }
