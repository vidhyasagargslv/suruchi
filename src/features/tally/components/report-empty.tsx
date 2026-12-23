import type { ComponentProps } from "react";
import { EmptyState } from "@/components/ui/feedback";

export function ReportEmpty(props: ComponentProps<typeof EmptyState>) {
  return <div className="report-empty"><EmptyState {...props} /></div>;
}
