"use client";
import Link from "next/link";
import { aiQuestionLabel, aiResultLabel } from "@/lib/aiResultPresentation";
import { useEffect, useState } from "react";
import { fetchSavedAiResultDocuments, type AiResultDocument } from "@/lib/api";
import { EmptyState } from "./EmptyState";

export function AiResultDocumentsSection() {
  const [items, setItems] = useState<AiResultDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(false);
    fetchSavedAiResultDocuments().then(rows => { if (!cancelled) setItems(rows); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);
  return <section className="ai-result-documents">
    <div className="section-label"><span>AI 결과 문서</span><span>{items.length}건</span></div>
    {loading ? <p role="status">저장한 답변을 확인하고 있어요…</p> : error ? <div className="card" role="alert"><p>저장한 답변을 불러오지 못했어요.</p><button className="btn-out" onClick={() => setAttempt(value => value + 1)}>저장한 답변 다시 불러오기</button></div> : !items.length ? <EmptyState kind="document" title="저장한 AI 답변이 없어요" description="채팅에서 다시 보고 싶은 답변 아래 ‘문서로 저장’을 눌러 주세요. 저장한 답변이 여기에 모여요." /> :
      <div className="document-list">{items.map((item) => <Link key={item.resultDocumentId} href={`/ai-result-documents/${item.resultDocumentId}`} className="document-list-item"><div className="document-list-main"><span className="tag">{aiQuestionLabel(item.questionType)}</span><strong>{item.title || "AI 결과 문서"}</strong><span className="ai-result-state">{aiResultLabel(item.jobStatus, item.resultStatus)}</span><span>{item.savedAt ? new Date(item.savedAt).toLocaleDateString("ko-KR") : ""}</span></div><span className="document-arrow">›</span></Link>)}</div>}
  </section>;
}
