import { ReportError } from "../components/report-error";
import { reportIssue } from "../report-issue";
import { useState, useRef } from "react";
import type { OutstandingFilter, OutstandingReport } from "../contracts";
import { Modal } from "@/components/ui/modal";
import { useBillDraft } from "./use-bill-draft";

export function Draft({
  report,
  filters,
  party,
  onClose,
}: {
  report: OutstandingReport;
  filters: OutstandingFilter;
  party: string;
  onClose: () => void;
}) {
  const pay = report.side === "payable";
  const area = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState("Copy text");
  const draft = useBillDraft(report, filters, party);
  const draftIssue = reportIssue(draft.error, draft.isPaused);
  async function copy() {
    const field = area.current;
    if (!field) return;
    field.select();
    try {
      await navigator.clipboard.writeText(field.value);
      setMessage("Copied");
    } catch {
      setMessage("Select and copy the text above");
    }
  }
  return (
    <Modal title={pay ? "Payment summary" : "Reminder draft"} onClose={onClose}>
      {draftIssue ? (
        <ReportError issue={draftIssue} detail="the draft" retry={() => draft.refetch()} busy={draft.isFetching} />
      ) : draft.data ? (
        <>
          <textarea
            ref={area}
            aria-label="Editable message"
            defaultValue={draft.data}
            onChange={() => setMessage("Copy text")}
          />
          <button className="wide dark" onClick={copy} aria-live="polite">
            {message}
          </button>
        </>
      ) : (
        <div className="skeleton-metric" role="status" aria-label="Preparing draft">
          <span className="skeleton-block" style={{ height: 175, marginTop: 14 }} />
          <span className="skeleton-block" style={{ height: 38 }} />
        </div>
      )}
    </Modal>
  );
}
