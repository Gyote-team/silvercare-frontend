"use client";
import Link from "next/link";
import { useEffect, useState, use } from "react";
import { useMe } from "@/lib/useMe";
import { PhoneFrame } from "@/components/PhoneFrame";
import { AiResultStatusNotice } from "@/components/AiResultStatusNotice";
import { aiQuestionLabel } from "@/lib/aiResultPresentation";
import { SafeMarkdown } from "@/components/SafeMarkdown";
import { fetchAiResultDocument, type AiResultDocument } from "@/lib/api";
import { citedEvidence } from "@/lib/aiResultEvidence";

export default function AiResultDocumentPage({ params }: { params: Promise<{ resultDocumentId: string }> }) {
  const { resultDocumentId } = use(params);
  const { me } = useMe();
  const [document, setDocument] = useState<AiResultDocument | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!me) return;
    let active = true;
    setDocument(null); setError("");
    fetchAiResultDocument(resultDocumentId).then(value => { if (active) setDocument(value); })
      .catch(() => { if (active) setError("문서를 불러오지 못했습니다."); });
    return () => { active = false; };
  }, [resultDocumentId, me]);
  const sources = citedEvidence(document?.citationJson ?? null);
  return <PhoneFrame tab="documents" userName={me?.name} userRole={me?.role}><div className="ai-result-page-head"><Link href="/documents" className="ai-result-back">‹ 문서함</Link><span className="ai-result-lock">🔒 나만 보기</span></div>{error ? <p className="msg error">{error}</p> : null}{!document && !error ? <p className="page-sub">문서를 불러오는 중…</p> : null}{document ? <article className="ai-result-detail"><header><div className="ai-result-kicker"><span className="ai-result-spark">✦</span><span>AI 결과 문서</span><span className={`ai-result-status${document.saveStatus === "SAVED" ? " is-saved" : ""}`}>{document.saveStatus === "SAVED" ? "저장됨" : "초안"}</span></div><h1>{document.title || "AI 결과 문서"}</h1><p>{document.savedAt ? new Date(document.savedAt).toLocaleString("ko-KR") : "저장 전 초안"} · {aiQuestionLabel(document.questionType)}</p></header><AiResultStatusNotice jobStatus={document.jobStatus} resultStatus={document.resultStatus} />{document.jobStatus === "SUCCEEDED" && <><div className="ai-result-content"><SafeMarkdown>{document.content || "표시할 내용이 없습니다."}</SafeMarkdown></div><details className="ai-result-sources"><summary><span>원문 근거</span><small>답변에 사용된 출처 확인</small></summary><div className="ai-result-source-list">{sources.length ? sources.map((source) => <div className="chat-evidence-item" key={source.citationId}><div><span>원문 근거</span><small>{source.pageNo ? `${source.pageNo}쪽` : "페이지 정보 없음"}</small></div><strong>{source.label || "의료문서"}</strong><blockquote>{source.sourceText || [source.value, source.unit].filter(Boolean).join(" ") || "원문 텍스트가 없습니다."}</blockquote>{source.documentId ? <Link href={`/documents/${encodeURIComponent(source.documentId)}`}>원본 문서 보기</Link> : null}</div>) : <p>인용된 원문 근거가 없습니다. 답변 내용을 원본 문서와 대조해 주세요.</p>}</div></details></>}</article> : null}</PhoneFrame>;
}
