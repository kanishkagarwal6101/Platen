/** Database status values in words, so no page shows `changes_requested` to a person. */
const PROOF_STATUS_WORDS: Record<string, string> = {
  pending: "Waiting for approval",
  approved: "Approved",
  changes_requested: "Changes requested",
  superseded: "Replaced by a newer version",
};

const DECISION_WORDS: Record<string, string> = {
  approved: "Approved",
  changes_requested: "Changes requested",
  carried_over: "Approval carried over from an earlier order",
};

export function proofStatusWords(status: string): string {
  return PROOF_STATUS_WORDS[status] ?? status;
}

export function decisionWords(decision: string): string {
  return DECISION_WORDS[decision] ?? decision;
}
