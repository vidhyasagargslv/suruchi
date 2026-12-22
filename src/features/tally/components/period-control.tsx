import { Tabs } from "@/components/ui/tabs";
import { periods, type Period } from "../contracts";

export function PeriodControl({ value, onChange }: { value: Period; onChange: (period: Period) => void }) {
  return (
    <Tabs
      options={periods}
      label="Sales and purchase period"
      value={value}
      onChange={onChange}
      format={(n) => n + "D"}
    />
  );
}
