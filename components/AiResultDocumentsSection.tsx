"use client";
import Link from "next/link";
import { aiQuestionLabel, aiResultLabel } from "@/lib/aiResultPresentation";
import { useEffect, useState } from "react";
import { fetchSavedAiResultDocuments, type AiResultDocument } from "@/lib/api";

export function AiResultDocumentsSection() {
  const [items, setItems] = useState<AiResultDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    fetchSavedAiResultDocuments()
      .then(value => { if (active) setItems(value); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return <section className="ai-result-documents">
    <div className="section-label"><span>AI 채팅 보관함</span><span>{items.length}건</span></div>
    <p className="ai-result-library-note">채팅에서 ‘답변을 내 문서에 보관’을 누른 답변만 이곳에 표시됩니다.</p>
    {loading ? <p className="page-sub">저장한 답변을 불러오는 중…</p> : null}
    {failed ? <p className="msg error">저장한 AI 답변을 불러오지 못했습니다. 잠시 후 다시 확인해 주세요.</p> : null}
    {!loading && !failed && !items.length ? <div className="card document-empty"><strong>저장한 AI 답변이 없습니다.</strong><p>채팅 답변 아래 ‘문서로 저장’을 누르면 여기에 보관됩니다.</p></div> : null}
    {!loading && !failed && items.length ? <div className="document-list">{items.map((item) => <Link key={item.resultDocumentId} href={`/ai-result-documents/${item.resultDocumentId}`} className="document-list-item"><div className="document-list-main"><span className="tag">{aiQuestionLabel(item.questionType)}</span><strong>{item.title || "AI 결과 문서"}</strong><span className="ai-result-state">{aiResultLabel(item.jobStatus, item.resultStatus)}</span><span>{item.savedAt ? new Date(item.savedAt).toLocaleDateString("ko-KR") : ""}</span></div><span className="document-arrow">›</span></Link>)}</div> : null}
  </section>;
}
