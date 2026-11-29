import Link from "next/link";
import { aiResultLabel } from "@/lib/aiResultPresentation";

export function AiResultStatusNotice({ jobStatus, resultStatus }: { jobStatus: string; resultStatus: string | null }) {
  if (jobStatus === "SUCCEEDED" && resultStatus !== "PARTIAL" && resultStatus !== "INSUFFICIENT") return null;
  const failed = jobStatus === "FAILED";
  const canceled = jobStatus === "CANCELED";
  const insufficient = jobStatus === "SUCCEEDED" && resultStatus === "INSUFFICIENT";
  const partial = jobStatus === "SUCCEEDED" && resultStatus === "PARTIAL";
  return <section className={`ai-result-notice${failed ? " is-failed" : ""}`} role={failed ? "alert" : "status"}>
    <strong>{aiResultLabel(jobStatus, resultStatus)}</strong>
    <p>{insufficient ? "선택한 문서만으로 답변에 필요한 정보를 충분히 찾지 못했어요. 문서를 추가하거나 질문을 바꿔 주세요."
      : partial ? "확인 가능한 내용만 표시했어요. 빠진 정보가 있을 수 있으니 원문과 함께 확인해 주세요."
      : failed ? "처리를 완료하지 못했어요. 문서함이나 원래 질문 화면에서 상태를 다시 확인해 주세요."
      : canceled ? "취소된 작업이에요. 문서함에서 필요한 자료를 다시 확인해 주세요."
      : "결과를 준비하고 있어요. 문서함에서 상태를 다시 확인해 주세요."}</p>
    {(insufficient || failed || canceled) && <Link href="/documents">문서함 확인하기 ›</Link>}
  </section>;
}
