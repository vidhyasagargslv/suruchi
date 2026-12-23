import { Fragment, type CSSProperties } from "react";
import { amountGroups, amountWidth } from "./amount-width";

export function Amount({
  as: Tag = "span",
  fit = false,
  className = "",
  children,
}: {
  as?: "span" | "div" | "strong" | "b";
  fit?: boolean;
  className?: string;
  children: string;
}) {
  const style: (CSSProperties & { "--amount-width": number }) | undefined =
    fit ? { "--amount-width": amountWidth(children) } : undefined;
  const groups = amountGroups(children);
  return (
    <Tag className={["money", fit && "fitted-amount", className].filter(Boolean).join(" ")} style={style}>
      {groups.length === 1 ? children : groups.map((group, index) => (
        <Fragment key={groups.length - index}>
          {index > 0 && <wbr />}
          {group}
        </Fragment>
      ))}
    </Tag>
  );
}
