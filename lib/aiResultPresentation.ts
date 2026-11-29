/** 실행 상태와 결과 완성도는 서로 다른 값이다. 근거 부족을 실행 실패로 표시하지 않는다. */
export function aiQuestionLabel(type: string) {
  const labels: Record<string, string> = {
    DOCUMENT_EASY_EXPLANATION: "서류 쉽게 보기", DOCUMENT_EXPLANATION: "서류 설명",
    LAB_RESULT_COMPARISON: "검사 결과 비교", TEST_RESULT_COMPARISON: "검사 결과 비교", COMPARISON: "검사 결과 비교",
    LAB_REFERENCE_RANGE: "검사 참고범위", MEDICATION_SUMMARY: "복약 안내", FOLLOW_UP_SCHEDULE: "다음 진료 안내",
    VISIT_CHECKLIST: "진료 준비", SOURCE_LOOKUP: "원문 확인", RESULT_DOCUMENT: "건강 안내"
  };
  return labels[type] ?? "건강 안내";
}
export function aiResultLabel(job: string, result: string | null) {
  if (job === "SUCCEEDED") {
    if (result === "INSUFFICIENT") return "근거 부족";
    if (result === "PARTIAL") return "일부 내용 확인";
    return "확인 완료";
  }
  if (job === "FAILED") return "처리 실패";
  if (job === "CANCELED") return "취소됨";
  if (job === "RUNNING") return "준비 중";
  if (job === "QUEUED" || job === "PENDING") return "준비 대기";
  return "상태 확인 필요";
}
