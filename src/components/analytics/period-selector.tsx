import { SegmentedControl, type SegmentOption, type SegmentedControlProps } from "../ui/segmented-control";

export type PeriodOption = SegmentOption;
export type PeriodSelectorProps = Omit<SegmentedControlProps, "label"> & { label?: string };

/** Provide value and onValueChange together when the selection is controlled. */
export function PeriodSelector({ label = "Reporting period", ...props }: PeriodSelectorProps) {
  return <SegmentedControl label={label} {...props} />;
}
