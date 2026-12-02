"use client";
import { AppSelect } from "@/components/AppSelect";
import { FeatureIcon, type FeatureIconName } from "@/components/FeatureIcon";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PhoneFrame } from "@/components/PhoneFrame";
import { HomeSchedules } from "@/components/HomeSchedules";
import { rememberAccount } from "@/lib/accountHint";
import { api, type CareRelation, type Me } from "@/lib/api";
import { useMe } from "@/lib/useMe";
import "./home.css";

function HomeContent({ me }: { me: Me }) {
  const params = useSearchParams();
  const [relations, setRelations] = useState<CareRelation[] | null>(null);
  const [relationError, setRelationError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState("");
  const [switchNotice, setSwitchNotice] = useState("");
  const caregiver = me.role === "CAREGIVER";
  const active = relations?.filter(row => row.status === "ACTIVE") ?? [];
  const targets = [...new Map(active.map(row => [row.patientId, row])).values()];
  const target = targets.find(row => row.patientId === selected);
  const patientId = caregiver ? target?.patientId : undefined;
  const ready = me.role === "PATIENT" || (caregiver && !!target && !relationError);
  const pending = relations?.filter(row => row.canAccept || row.canReject || row.canCancel) ?? [];
  const scope = (path: string) => patientId ? `${path}?patientId=${encodeURIComponent(patientId)}` : path;

  useEffect(() => {
    rememberAccount();
    try {
      const switched = sessionStorage.getItem("silvercare:role-switch");
      sessionStorage.removeItem("silvercare:role-switch");
      if (switched === me.role && (switched === "PATIENT" || switched === "CAREGIVER")) setSwitchNotice(switched === "PATIENT" ? "개인 계정으로 바뀌었어요. 내 건강을 기록하는 화면이에요." : "보호자 계정으로 바뀌었어요. 연결된 분의 건강을 확인하는 화면이에요.");
    } catch { /* 저장소를 사용할 수 없어도 현재 역할 표시는 유지한다. */ }
  }, [me.role]);
  useEffect(() => {
    const controller = new AbortController();
    let running = false;
    async function load() {
      if (running) return;
      running = true;
      try {
        const rows = await api<CareRelation[]>("/api/care-relations", { signal: controller.signal });
        if (controller.signal.aborted) return;
        setRelations(rows); setRelationError(false);
        const choices = [...new Map(rows.filter(row => row.status === "ACTIVE").map(row => [row.patientId, row])).values()];
        setSelected(previous => choices.some(row => row.patientId === previous) ? previous : choices.length === 1 ? choices[0].patientId : "");
      } catch {
        if (!controller.signal.aborted) { setRelations(null); setSelected(""); setRelationError(true); }
      } finally { running = false; }
    }
    void load();
    const timer = window.setInterval(() => { if (!document.hidden) void load(); }, 15000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [me.id, attempt]);

  return <PhoneFrame tab="home" userName={me.name} userRole={me.role} scrollClassName="home-screen">
    <header className="home-welcome">
      <p>안녕하세요, {me.name} 님</p>
      <h1>{caregiver ? "함께 챙기는 건강" : "오늘도 건강한 하루"}</h1>
      <span>{caregiver ? "누구의 건강을 살펴볼까요?" : "오늘의 일정과 몸 상태를 차근차근 챙겨요."}</span>
    </header>

    {switchNotice && <p className="home-notice" role="status">{switchNotice}</p>}
    {caregiver && <section className="home-target" aria-label="건강을 확인할 개인">
      <label htmlFor="home-patient">지금 보고 있는 분</label>
      {relations && targets.length > 0 && <div className="home-person-picker">
        <span className="home-person-avatar" aria-hidden="true">{target?.counterpartName.slice(0, 1) ?? <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="3" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></svg>}</span>
        <AppSelect id="home-patient" value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">돌보는 분을 선택해 주세요</option>
        {targets.map(row => <option key={row.patientId} value={row.patientId}>{row.counterpartName} 님</option>)}
      </AppSelect>
      </div>}
      {!relations && !relationError && <p role="status">연결된 분을 확인하고 있어요…</p>}
      {relations && !targets.length && <p>연결된 분이 없어요. 먼저 개인에게 연결을 요청해 주세요.</p>}
      {target && <p><strong>{target.counterpartName} 님</strong>의 일정과 기록을 확인해요.</p>}
      <Link href="/account">돌보는 분 연결 관리 ›</Link>
    </section>}
    {relationError && <div className="home-notice" role="alert"><p>연결 상태를 확인하지 못했어요.</p><button type="button" onClick={() => setAttempt(value => value + 1)}>연결 다시 확인</button></div>}
    {params.get("ok") === "requested" && <p className="home-notice" role="status">연결 요청을 보냈어요. 상대방이 수락하면 함께 기록을 볼 수 있어요.</p>}
    {params.get("error") === "code" && <p className="home-notice" role="alert">초대 코드를 확인해 주세요. <Link href="/account">연결 관리로 이동</Link></p>}

    {ready ? <HomeSchedules key={`${me.id}:${patientId ?? "self"}`} patientId={patientId} /> : caregiver && relations && !relationError && <section className="home-panel"><h2>오늘 남은 일정</h2><p>{targets.length ? "위에서 돌보는 분을 선택하면 일정을 볼 수 있어요." : "개인과 연결하면 함께 일정을 관리할 수 있어요."}</p></section>}

    <section className="home-shortcuts" aria-labelledby="home-shortcuts-title">
      <h2 id="home-shortcuts-title">무엇을 할까요?</h2>
      <div className="home-action-list">
        {[
          ["record", caregiver ? "건강 상태 적기" : "내 건강 적기", "오늘 몸 상태를 글이나 음성으로 남겨요", scope("/records")],
          ["document", "병원 서류 올리기", "서류를 올리고 쉬운 설명을 확인해요", scope("/documents")],
          ["visit", "병원 방문", "병원 가는 날과 지난 방문을 확인해요", scope("/timeline")],
          ["schedule", "내 일정", "복약·검사·재진 일정을 관리해요", scope("/schedules")]
        ].map(([icon, title, description, href]) => <Link className="home-action" key={href} href={href}>
          <span className="home-action-icon" aria-hidden="true"><FeatureIcon name={icon as FeatureIconName} /></span><span><strong>{title === "병원 방문" ? <><span className="standard-copy">병원 방문</span><span className="easy-copy">병원 가는 날</span></> : title}</strong><small>{description}</small></span><span className="home-chevron" aria-hidden="true">›</span>
        </Link>)}
      </div>
    </section>

    <section className="home-panel home-review" aria-labelledby="home-review-title">
      <h2 id="home-review-title">확인할 안내</h2>
      <Link className="home-review-link" href={`${scope("/action-items")}${patientId ? "&" : "?"}approvalStatus=PENDING`}><span><strong>문서에서 찾은 건강 안내</strong><small>복약·검사·재진 안내를 확인하고 일정으로 등록해요.</small></span><span aria-hidden="true">›</span></Link>
      <p className="home-fine-print">확인 전 안내는 아직 확정된 일정이 아니에요.</p>
      {!!pending.length && <Link className="home-connection-link" href="/account">연결 요청 {pending.length}건 확인하기 ›</Link>}
      {me.role === "PATIENT" && relations && !active.length && <p className="home-independent">보호자 없이도 건강기록과 일정을 관리할 수 있어요. <Link href="/account">보호자 연결</Link></p>}
    </section>

    <Link className="home-previsit" href={scope("/previsit")}><span aria-hidden="true">✧</span><span><strong>진료 전 건강 요약</strong><small>기록을 모아 병원 갈 준비를 해요</small></span><span aria-hidden="true">›</span></Link>
  </PhoneFrame>;
}

function HomeBody() {
  const { me, loading } = useMe();
  if (loading) return <PhoneFrame tab="home"><p role="status">홈을 준비하고 있어요…</p></PhoneFrame>;
  if (!me) return <PhoneFrame tab="home"><p role="alert">계정을 확인하지 못했어요. <Link href="/login">다시 로그인</Link></p></PhoneFrame>;
  return <HomeContent key={`${me.id}:${me.role}`} me={me} />;
}
export default function HomePage() { return <Suspense><HomeBody /></Suspense>; }
