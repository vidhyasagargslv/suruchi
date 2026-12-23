"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Notice } from "@/components/ui/feedback";
import { Icon } from "@/components/ui/icon";

const Modal = dynamic(() => import("@/components/ui/modal").then((module) => module.Modal));

type CsvFile = { filename: string; blob: Blob };
export function ExportButton({ run }: { run: ((signal: AbortSignal) => Promise<CsvFile>) | undefined }) {
  const abort = useRef<AbortController | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<{ url: string; filename: string } | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!file) return;
    const timer = setTimeout(() => setFile(null), 60000);
    return () => {
      clearTimeout(timer);
      URL.revokeObjectURL(file.url);
    };
  }, [file]);
  async function save() {
    if (!run || abort.current) return;
    const controller = new AbortController();
    abort.current = controller;
    setPending(true);
    setFile(null);
    try {
      const result = await run(controller.signal);
      controller.signal.throwIfAborted();
      const url = URL.createObjectURL(result.blob);
      setFile({ url, filename: result.filename });
      // Attach the link before clicking it. Keep a manual download available
      // if browser policy suppresses an automatic save after asynchronous reads.
      const link = document.createElement("a");
      link.download = result.filename;
      link.href = url;
      link.hidden = true;
      document.body.append(link);
      try {
        link.click();
      } finally {
        link.remove();
      }
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error && !(e instanceof TypeError)
            ? e.message
            : "Could not prepare the CSV. Check your connection and try again.",
        );
    } finally {
      controller.abort();
      abort.current = null;
      setPending(false);
    }
  }
  return (
    <>
      <button
        className="export"
        type="button"
        disabled={!run || pending}
        onClick={save}
        aria-busy={pending}
        aria-label={pending ? "Preparing CSV" : "Export CSV"}
        title="Export filtered records as CSV"
      >
        <Icon name="down" />
        <span className="hide">{pending ? "Saving…" : "Export"}</span>
      </button>
      {file && (
        <div className="download-note" role="status">
          CSV ready{" "}
          <a href={file.url} download={file.filename}>
            Download CSV
          </a>
          <button aria-label="Dismiss download" onClick={() => setFile(null)}>
            <Icon name="close" />
          </button>
        </div>
      )}
      {error && (
        <Modal title="Export unavailable" onClose={() => setError("")}>
          <Notice>{error}</Notice>
        </Modal>
      )}
    </>
  );
}
