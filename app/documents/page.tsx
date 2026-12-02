"use client";
import { AppSelect } from "@/components/AppSelect";
import { EmptyState } from "@/components/EmptyState";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PhoneFrame } from "@/components/PhoneFrame";
import { AiResultDocumentsSection } from "@/components/AiResultDocumentsSection";
import {
  ApiRequestError,
  api,
  deleteDocument,
  fetchAiDocuments,
  fetchMedicalDocuments,
  uploadDocument,
  type AiDocumentListItem,
  type CareRelation,
  type MedicalDocumentListItem
} from "@/lib/api";
import { useEasyMode } from "@/lib/useEasyMode";
import { useMe } from "@/lib/useMe";
import type { VisitPage } from "@/lib/visits";

const documentTypeLabels: Record<string, string> = {
  LAB_RESULT: "검사결과지",
  PRESCRIPTION: "처방전·복약안내",
  DIAGNOSIS: "진단서",
  DISCHARGE_GUIDE: "퇴원·진료 안내문",
  UNKNOWN: "의료문서"
};

function documentTypeLabel(type: string) {
  return documentTypeLabels[type] ?? "의료문서";
}

function documentStatusLabel(document: AiDocumentListItem) {
  if (document.jobStatus === "SUCCEEDED") {
    if (document.resultStatus === "PARTIAL") return "일부 내용 확인";
    if (document.resultStatus === "INSUFFICIENT") return "근거 부족";
    return document.resultStatus === "COMPLETE" ? "AI 설명 완료" : "AI 설명 확인";
  }
  if (document.jobStatus === "RUNNING") {
    return "AI 설명 생성 중";
  }
  if (document.jobStatus === "FAILED") {
    return "AI 설명 생성 실패";
  }
  return "AI 설명 대기 중";
}

function formatDate(value: string | null) {
  if (!value) {
    return "진료일 미등록";
  }
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(new Date(value));
}

// 한 번에 올릴 수 있는 파일의 최대 크기(20MB)
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

// 분석이 끝나지 않은 문서의 상태 문구
const pendingStatusLabels: Record<string, string> = {
  UPLOADED: "분석 대기 중",
  PROCESSING: "분석 중",
  FAILED: "분석 실패"
};

// 업로드할 때 고를 수 있는 진료 방문
type VisitOption = { visitId: string; visitedOn: string | null; hospitalName?: string | null; department?: string | null };

// 어느 환자의 문서 목록인지 함께 기억하는 조회 결과
type MedicalDocumentsState = {
  patientId: string | null;
  items: MedicalDocumentListItem[];
  failed: boolean;
};


// 업로드 중복 방지용 키를 만든다(randomUUID가 없는 HTTP 환경은 시간+난수)
function createIdempotencyKey() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// 업로드 실패 원인을 사용자에게 보여줄 문장으로 바꾼다
function uploadErrorMessage(reason: unknown) {
  if (reason instanceof ApiRequestError) {
    if (reason.status === 403) {
      return "이 환자의 문서를 올릴 권한이 없습니다.";
    }
    if (reason.error !== "server" && reason.error !== "fail") {
      return reason.error;
    }
  }
  return "문서를 올리지 못했습니다. 잠시 후 다시 시도해 주세요.";
}

// 진료일·문서 종류·파일을 골라 문서를 올리는 영역
function UploadZone({
  patientId,
  onUploaded
}: {
  patientId?: string;
  onUploaded: () => void;
}) {
  const router = useRouter();
  const easy = useEasyMode();
  const [step, setStep] = useState(0);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const [visits, setVisits] = useState<VisitOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setLoadFailed(false); setVisits([]);
    async function load() {
      const found: VisitOption[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < 100; page++) {
        const query = new URLSearchParams({ size: "100", includeCanceled: "false" });
        if (patientId) query.set("patientId", patientId);
        if (cursor) query.set("cursor", cursor);
        const result = await api<VisitPage>(`/api/visits?${query}`, { signal: controller.signal });
        found.push(...result.items.map(visit => ({ visitId: visit.visitId, visitedOn: visit.visitedOn, hospitalName: visit.hospitalName, department: visit.department })));
        if (!result.hasNext) {
          if (!controller.signal.aborted) setVisits(found);
          return;
        }
        if (!result.nextCursor || result.nextCursor === cursor) throw new Error("invalid cursor");
        cursor = result.nextCursor;
      }
      throw new Error("too many visits");
    }
    void load().catch(() => { if (!controller.signal.aborted) setLoadFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [patientId, attempt]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [visitId, setVisitId] = useState("");
  const [docType, setDocType] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const selectedVisitId = visits.some((visit) => visit.visitId === visitId)
    ? visitId
    : visits[0]?.visitId ?? "";

  useEffect(() => {
    if (easy && stepHeading.current) {
      stepHeading.current.focus({ preventScroll: true });
      stepHeading.current.scrollIntoView({ block: "start" });
    }
  }, [easy, step, visits.length]);

  // 고른 파일과 중복 방지 키를 비운다
  function clearFile() {
    setFile(null);
    setIdempotencyKey("");
    if (fileInput.current) {
      fileInput.current.value = "";
    }
  }

  async function handleUpload() {
    setMessage("");
    setError("");
    if (!selectedVisitId) {
      return;
    }
    if (!file) {
      setError("올릴 파일을 선택해 주세요.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("파일이 20MB를 넘어요. 더 작은 파일을 올려 주세요.");
      return;
    }
    setUploading(true);
    try {
      await uploadDocument(selectedVisitId, file, idempotencyKey, docType || undefined);
      clearFile(); setStep(easy ? 3 : 0);
      setMessage("문서를 올렸어요. AI 분석이 끝나면 아래 목록에 표시돼요.");
      onUploaded();
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 401) {
        router.replace("/login");
        return;
      }
      setError(uploadErrorMessage(caught));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="doc-upload-zone">
      <div className="icon-circle">📷</div>
      <h2>병원 서류 올리기</h2>
      <p>검사결과지·처방전·진료 안내문을 사진이나 PDF로 올려 주세요.</p>
      {loading ? <p className="hint">진료 정보를 불러오는 중…</p> : null}
      {loadFailed ? (
        <div role="alert"><p>병원 방문을 불러오지 못했어요.</p><button className="btn-out" type="button" onClick={() => setAttempt(value => value + 1)}>방문 다시 확인</button></div>
      ) : null}
      {!loading && !loadFailed && visits.length === 0 ? (
        <p className="hint">서류를 연결할 병원 방문을 먼저 추가해 주세요. <Link className="document-visit-link" href={patientId ? `/timeline?patientId=${encodeURIComponent(patientId)}` : "/timeline"}>병원 방문 추가하러 가기 ›</Link></p>
      ) : null}
      {visits.length > 0 ? (
        <>
          {easy && <ol className="easy-steps" aria-label="서류 올리기 순서">{["방문 선택", "파일 선택", "확인·올리기"].map((label, index) => <li key={label} aria-current={Math.min(step, 2) === index ? "step" : undefined}>{index + 1}. {label}</li>)}</ol>}
          {easy && <h3 className="easy-step-title" tabIndex={-1} ref={stepHeading}>{["어느 방문의 서류인가요?", "올릴 서류를 선택해 주세요", "맞는지 확인하고 올려 주세요", "서류를 올렸어요"][step]}</h3>}
          <div hidden={easy && step !== 0}>
          <label className="upload-field">
            진료일
            <AppSelect
              disabled={uploading}
              value={selectedVisitId}
              onChange={(event) => {
                setVisitId(event.target.value);
                // 같은 키를 다른 방문에 쓰면 서버가 거절하므로 키를 새로 만든다
                if (file) {
                  setIdempotencyKey(createIdempotencyKey());
                }
              }}
            >
              {visits.map((visit) => (
                <option key={visit.visitId} value={visit.visitId}>
                  {formatDate(visit.visitedOn)} · {visit.hospitalName || "병원명 미입력"}{visit.department ? ` · ${visit.department}` : ""}
                </option>
              ))}
            </AppSelect>
          </label>
          </div>
          <div hidden={easy && step !== 1}>
          <label className="upload-field">
            문서 종류 (선택)
            <AppSelect
              disabled={uploading}
              value={docType}
              onChange={(event) => {
                setDocType(event.target.value);
                // 같은 키로 다시 보내면 서버가 기존 결과를 돌려주고 바꾼 문서 종류는 반영하지 않으므로 키를 새로 만든다
                if (file) {
                  setIdempotencyKey(createIdempotencyKey());
                }
              }}
            >
              <option value="">선택 안 함</option>
              {Object.entries(documentTypeLabels)
                .filter(([type]) => type !== "UNKNOWN")
                .map(([type, label]) => (
                  <option key={type} value={type}>{label}</option>
                ))}
            </AppSelect>
          </label>
          <div className="upload-field">
            <span>파일</span>
            <label className="upload-file-row">
              <input
                ref={fileInput}
                disabled={uploading}
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                onChange={(event) => {
                  const picked = event.target.files?.[0] ?? null;
                  setFile(picked); setStep(easy ? 1 : 0);
                  setIdempotencyKey(picked ? createIdempotencyKey() : "");
                  setMessage("");
                  setError("");
                }}
              />
              <span className={file ? "upload-file-name" : "upload-file-name empty"}>
                {file ? file.name : "선택된 파일 없음"}
              </span>
              {file ? (
                <button
                  type="button"
                  className="upload-file-clear"
                  aria-label="선택한 파일 지우기"
                  disabled={uploading}
                  onClick={(event) => {
                    // 바깥 label이 파일 선택 창을 열지 않게 막는다
                    event.preventDefault();
                    clearFile();
                    setMessage("");
                    setError("");
                  }}
                >
                  ✕
                </button>
              ) : null}
              <span className="upload-file-button">파일 선택</span>
            </label>
          </div>
          </div>
          {easy && step === 2 && <div className="easy-upload-review">
            <dl><div><dt>병원 방문</dt><dd>{formatDate(visits.find(visit => visit.visitId === selectedVisitId)?.visitedOn ?? null)} · {visits.find(visit => visit.visitId === selectedVisitId)?.hospitalName || "병원명 미입력"}</dd></div>
            <div><dt>올릴 파일</dt><dd>{file?.name || "파일을 선택해 주세요"}</dd></div>
            <div><dt>문서 종류</dt><dd>{docType ? documentTypeLabel(docType) : "선택 안 함"}</dd></div></dl>
            <p>이 방문에 서류를 연결하고 AI 설명을 준비해요.</p>
          </div>}
          {easy && step < 2 && <button type="button" className="btn-primary" disabled={uploading || (step === 0 ? !selectedVisitId : !file)} onClick={() => {
            if (step === 1 && file && file.size > MAX_UPLOAD_BYTES) { setError("파일이 20MB를 넘어요. 더 작은 파일을 골라 주세요."); return; }
            setError(""); setStep(value => value + 1);
          }}>{step === 0 ? "다음 · 파일 선택" : "다음 · 내용 확인"}</button>}
          <button type="button" className="btn-primary" hidden={easy && step !== 2} disabled={uploading} onClick={handleUpload}>
            {uploading ? "올리는 중…" : "문서 올리기"}
          </button>
          {easy && step > 0 && step < 3 && <button className="btn-out" type="button" disabled={uploading} onClick={() => { setError(""); setStep(value => value - 1); }}>이전 단계</button>}
        </>
      ) : null}
      {message ? <p className="msg" role="status">{message}</p> : null}
      {easy && step === 3 && <button className="btn-primary" type="button" onClick={() => { setMessage(""); setStep(0); }}>다른 서류 올리기</button>}
      {error ? <p className="msg error">{error}</p> : null}
    </div>
  );
}

// AI 분석이 끝나지 않은 문서 목록(상세 화면 링크 없음, 여기서 바로 삭제)
function PendingDocuments({
  documents,
  onDeleted
}: {
  documents: MedicalDocumentListItem[];
  onDeleted: () => void;
}) {
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  // 삭제에 성공한 문서는 재조회를 기다리지 않고 바로 숨긴다
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const pending = documents.filter(
    (document) =>
      document.documentStatus in pendingStatusLabels && !deletedIds.includes(document.documentId)
  );
  if (pending.length === 0) {
    return null;
  }

  async function handleDelete(documentId: string) {
    if (!window.confirm("이 문서를 삭제할까요?\n삭제한 문서는 문서함에서 사라집니다.")) {
      return;
    }
    setDeletingId(documentId);
    setDeleteError("");
    try {
      await deleteDocument(documentId);
      setDeletedIds((ids) => [...ids, documentId]);
      onDeleted();
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 401) {
        router.replace("/login");
        return;
      }
      if (caught instanceof ApiRequestError && caught.status === 404) {
        setDeleteError("문서를 찾을 수 없거나 삭제 권한이 없습니다.");
      } else if (caught instanceof ApiRequestError && caught.status === 409) {
        setDeleteError("이미 삭제된 문서입니다.");
      } else {
        setDeleteError("문서를 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      <div className="section-label">
        <span>분석 대기 문서</span>
        <span>{pending.length}건</span>
      </div>
      {deleteError ? <p className="msg error">{deleteError}</p> : null}
      <div className="document-list">
        {pending.map((document) => (
          <div key={document.documentId} className="document-list-item">
            <div className="document-list-main">
              <span className="tag">{documentTypeLabel(document.documentType)}</span>
              <strong>{document.documentName}</strong>
              <span>{formatDate(document.visitedOn)} · {document.author.name}</span>
            </div>
            <div className="document-list-side">
              <span className="tag orange">{pendingStatusLabels[document.documentStatus]}</span>
              <button
                type="button"
                className="btn-tiny btn-out"
                disabled={deletingId !== null}
                onClick={() => handleDelete(document.documentId)}
              >
                {deletingId === document.documentId ? "삭제 중…" : "삭제"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function DocumentsPageContent() {
  const { me, loading } = useMe();
  const searchParams = useSearchParams();
  const [documents, setDocuments] = useState<AiDocumentListItem[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState(false);
  const [loadingRelations, setLoadingRelations] = useState(false);
  const [error, setError] = useState("");
  const [relations, setRelations] = useState<CareRelation[]>([]);
  const [medical, setMedical] = useState<MedicalDocumentsState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const patientId = searchParams.get("patientId");

  useEffect(() => {
    if (!me) {
      return;
    }
    if (me.role === "CAREGIVER" && !patientId) {
      setLoadingDocuments(false);
      return;
    }

    let cancelled = false;
    setLoadingDocuments(true);
    setError("");
    fetchAiDocuments({ patientId: patientId ?? undefined, page: 0, size: 20 })
      .then((response) => {
        if (!cancelled) {
          setDocuments(response.items);
        }
      })
      .catch((reason: unknown) => {
        if (cancelled) {
          return;
        }
        if (reason instanceof ApiRequestError && reason.status === 403) {
          setError("이 환자의 문서를 조회할 권한이 없습니다.");
        } else {
          setError("의료문서를 불러오지 못했습니다.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingDocuments(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [me, patientId]);

  useEffect(() => {
    if (!me || me.role !== "CAREGIVER" || patientId) {
      return;
    }

    let cancelled = false;
    setLoadingRelations(true);
    api<CareRelation[]>("/api/care-relations")
      .then((rows) => {
        if (!cancelled) {
          setRelations(rows.filter((row) => row.status === "ACTIVE"));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("연결된 환자 정보를 불러오지 못했습니다.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingRelations(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [me, patientId]);

  useEffect(() => {
    if (!me || (me.role === "CAREGIVER" && !patientId)) {
      return;
    }

    let cancelled = false;
    fetchMedicalDocuments(patientId ?? undefined)
      .then((response) => {
        if (!cancelled) {
          setMedical({ patientId, items: response.items, failed: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMedical({ patientId, items: [], failed: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [me, patientId, reloadKey]);

  // 다른 환자의 목록이 남아 있으면 쓰지 않는다
  const currentMedical = medical && medical.patientId === patientId ? medical : null;
  const medicalDocuments = currentMedical?.items ?? [];
  const hasPending = medicalDocuments.some(
    (item) => item.documentStatus === "UPLOADED" || item.documentStatus === "PROCESSING"
  );

  // 분석 대기 문서가 있는 동안만 3초마다 의료문서 목록을 다시 받는다
  useEffect(() => {
    if (!hasPending) {
      return;
    }
    let cancelled = false;
    let busy = false;

    async function tick() {
      if (busy) {
        return;
      }
      busy = true;
      try {
        const response = await fetchMedicalDocuments(patientId ?? undefined);
        if (!cancelled) {
          setMedical({ patientId, items: response.items, failed: false });
        }
      } catch {
        // 보이던 목록은 그대로 두고 다음 주기에 다시 받습니다.
      } finally {
        busy = false;
      }
    }

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        tick();
      }
    }, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [hasPending, patientId, reloadKey]);

  if (loading || !me) {
    return <PhoneFrame tab="documents"><p className="page-sub">불러오는 중…</p></PhoneFrame>;
  }

  const caregiverNeedsPatient = me.role === "CAREGIVER" && !patientId;

  return (
    <PhoneFrame tab="documents" chatLocked={me.role === "CAREGIVER"} userName={me.name} userRole={me.role} scrollClassName="documents-screen">
      <header className="workspace-heading"><span>병원 서류를 한곳에</span><h1>문서함</h1><p>서류를 올리고, 원문과 쉬운 설명을 함께 확인해요.</p></header>

      <div className="document-reading-guide"><span aria-hidden="true">①</span> 서류 올리기 <span aria-hidden="true">→</span><span aria-hidden="true">②</span> 설명 확인하기</div>

      {!caregiverNeedsPatient ? (
        <UploadZone
          key={patientId ?? "self"}
          patientId={patientId ?? undefined}
          onUploaded={() => setReloadKey((value) => value + 1)}
        />
      ) : null}

      <PendingDocuments
        documents={medicalDocuments}
        onDeleted={() => setReloadKey((value) => value + 1)}
      />

      <div className="section-label">
        <span>AI 설명 문서</span>
        <span>{documents.length}건</span>
      </div>

      {caregiverNeedsPatient && !loadingRelations && !error && relations.length === 0 ? <EmptyState kind="connection" title="서류를 함께 볼 분을 연결해 주세요" description="개인과 연결하면 그분의 병원 서류와 쉬운 설명을 함께 볼 수 있어요."><Link className="btn-primary" href="/account">개인 연결 관리</Link></EmptyState> : caregiverNeedsPatient ? (
        <section className="card document-empty">
          <strong>서류를 확인할 분을 선택해 주세요.</strong>
          <p>연결된 분을 선택하면 병원 서류와 설명을 볼 수 있어요.</p>
          {loadingRelations ? <p className="page-sub">연결된 분을 확인하고 있어요…</p> : null}
          {!loadingRelations && error && <Link className="btn-out" href="/account">개인 연결 관리</Link>}
          {!loadingRelations && relations.length > 0 ? (
            <div className="document-patient-options">
              {relations.map((relation) => (
                <Link
                  key={relation.id}
                  className="btn-secondary"
                  href={`/documents?patientId=${encodeURIComponent(relation.patientId)}`}
                >
                  {relation.counterpartName} 문서 보기
                </Link>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {loadingDocuments ? <p className="page-sub">문서를 불러오는 중…</p> : null}
      {error ? <p className="msg error">{error}</p> : null}

      {!loadingDocuments && !error && !caregiverNeedsPatient && documents.length === 0 ? (
        <EmptyState kind="document" title="아직 설명이 준비된 서류가 없어요" description="처방전이나 검사결과지를 위에서 올려 주세요. 분석이 끝나면 쉬운 설명을 이곳에서 다시 볼 수 있어요." />
      ) : null}

      <div className="document-list">
        {documents.map((document) => (
          <Link
            key={document.documentId}
            href={`/documents/${document.documentId}${patientId ? `?patientId=${encodeURIComponent(patientId)}` : ""}`}
            className="document-list-item"
          >
            <div className="document-list-main">
              <span className="tag">{documentTypeLabel(document.documentType)}</span>
              <strong>{document.documentName}</strong>
              <span>{formatDate(document.visitedOn)} · {document.authorName}</span>
            </div>
            <div className="document-list-side">
              <span className="tag orange">{documentStatusLabel(document)}</span>
              <span className="document-arrow" aria-hidden="true">›</span>
            </div>
          </Link>
        ))}
      </div>
      {me.role !== "CAREGIVER" && <details className="document-summary-library"><summary>따로 만든 건강 요약 문서 보기</summary><AiResultDocumentsSection /></details>}
    </PhoneFrame>
  );
}

export default function DocumentsPage() {
  return (
    <Suspense>
      <DocumentsPageContent />
    </Suspense>
  );
}
