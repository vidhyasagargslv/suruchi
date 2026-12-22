import {
  ChartNoAxesCombined,
  LayoutGrid,
  ShoppingCart,
  Wallet,
  WalletCards,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./shell.module.css";

const navigationIcons = {
  overview: LayoutGrid,
  receivables: Wallet,
  payables: WalletCards,
  sales: ChartNoAxesCombined,
  purchases: ShoppingCart,
} as const;

type NavigationIcon = keyof typeof navigationIcons;

export interface NavigationItem {
  label: string;
  href: string;
  icon: NavigationIcon;
  current?: boolean;
  badge?: string | number;
}

export interface NavigationGroup {
  label?: string;
  items: readonly NavigationItem[];
}

interface SidebarProps {
  groups: readonly NavigationGroup[];
  footer?: ReactNode;
  brandName?: string;
  homeHref?: string;
  navigationLabel?: string;
}

function Wordmark({ name }: { name: string }) {
  return (
    <>
      <svg aria-hidden="true" viewBox="0 0 38 44" width="33" height="38">
        <path
          fill="#e99c16"
          d="M19 1C16 10 2 18 2 27a17 17 0 0 0 34 0C36 18 23 10 19 1Z"
        />
        <path fill="#ffcc52" d="M19 1Q30 22 6 38C-7 23 14 13 19 1Z" />
        <path fill="#fff9df" d="M8 29Q18 30 27 18Q28 36 14 36Q11 35 8 29Z" />
      </svg>
      <span>{name}</span>
    </>
  );
}

export function Sidebar({
  groups,
  footer,
  brandName = "Suruchi",
  homeHref,
  navigationLabel = "Workspace navigation",
}: SidebarProps) {
  return (
    <aside className={styles.sidebar}>
      {homeHref ? (
        <Link href={homeHref} className={styles.brand}>
          <Wordmark name={brandName} />
        </Link>
      ) : (
        <div className={styles.brand}>
          <Wordmark name={brandName} />
        </div>
      )}
      <nav aria-label={navigationLabel} className={styles.navigation}>
        {groups.map((group) => (
          <div key={group.label ?? group.items[0]?.label} className={styles.group}>
            {group.label && <p className={styles.groupLabel}>{group.label}</p>}
            <ul className={styles.items} role="list">
              {group.items.map(({ label, href, icon, current, badge }) => {
                const Icon = navigationIcons[icon];

                return (
                  <li key={`${href}:${label}`}>
                    <Link
                      href={href}
                      aria-current={current ? "page" : undefined}
                      className={styles.navLink}
                    >
                      <Icon aria-hidden="true" size={17} strokeWidth={1.7} />
                      <span>{label}</span>
                      {badge !== undefined && (
                        <span className={styles.badge}>{badge}</span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      {footer && <div className={styles.sidebarFooter}>{footer}</div>}
    </aside>
  );
}
