import styles from "./ui.module.css";

export type AvatarTone = "gold" | "green" | "blue" | "rose" | "lavender";

export function Avatar({
  name,
  tone = "gold",
}: Readonly<{ name: string; tone?: AvatarTone }>) {
  const initials = name.trim().split(/\s+/u).slice(0, 2)
    .map((part) => Array.from(part)[0] ?? "").join("").toLocaleUpperCase("en-IN");

  return <span aria-hidden="true" className={styles.avatar} data-tone={tone}>{initials || "?"}</span>;
}
