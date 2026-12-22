"use client";

import { useState, type ReactNode } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dropdown } from "@/components/ui/dropdown";
import { EmptyState, Notice, StatusBadge } from "@/components/ui/feedback";
import { Icon, iconNames } from "@/components/ui/icon";
import { Input, PasswordInput } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { RowSkeleton } from "@/components/ui/skeleton";
import { Tabs } from "@/components/ui/tabs";
import { AsOfBadge } from "@/features/tally/components/as-of-badge";
import { GheePour } from "@/features/tally/components/ghee-pour";
import { OverdueStatus } from "@/features/tally/components/overdue-status";
import { PeriodControl } from "@/features/tally/components/period-control";
import type { Period, RankBy } from "@/features/tally/contracts";
import { BalancePreview, Charts, InvoicePreview, ListPreview, LoadingPreview } from "./report-previews";
import "@/features/tally/suruchi.css";
import styles from "./gallery.module.css";

const sections = {
  controls: "Controls",
  feedback: "Feedback",
  reports: "Reports",
  identity: "Brand & icons",
};

function Example({
  title,
  children,
  wide,
  standalone,
}: {
  title: string;
  children: ReactNode;
  wide?: boolean;
  standalone?: boolean;
}) {
  return (
    <section className={wide ? styles.wide : styles.example}>
      <h3>{title}</h3>
      <div className={standalone ? styles.fields : "suruchi " + styles.demo}>{children}</div>
    </section>
  );
}

function Controls() {
  const [period, setPeriod] = useState<Period>(30);
  const [rank, setRank] = useState<RankBy>("item");
  const [dialog, setDialog] = useState<"modal" | "sheet" | null>(null);
  const [label, setLabel] = useState("");
  return (
    <>
      <Example title="Button · Modal">
        <div className={styles.row}>
          <Button variant="dark" onClick={() => setDialog("modal")}>
            Preview dialog
          </Button>
          <Button onClick={() => setDialog("sheet")}>Open sheet</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className={styles.row}>
          <Button variant="plain" onClick={() => setDialog("modal")}>
            Quick preview
          </Button>
          <Button variant="view-all" onClick={() => setDialog("sheet")}>
            View all <Icon name="next" />
          </Button>
        </div>
        {dialog && (
          <Modal
            sheet={dialog === "sheet"}
            title="Report preview"
            subtitle="Sample account"
            onClose={() => setDialog(null)}
          >
            <Notice>
              <Avatar name="Sample account" index={0} />
              {rank === "item" ? "Products" : "Customers"} · Last {period} days
            </Notice>
          </Modal>
        )}
      </Example>
      <Example title="Tabs · Dropdown · PeriodControl">
        <div className={styles.row}>
          <Tabs
            label="Grouping"
            options={["item", "party"] as const}
            value={rank}
            onChange={setRank}
            format={(v) => (v === "item" ? "Products" : "Customers")}
          />
          <Dropdown
            label="Group by"
            options={
              [
                { value: "item", label: "Products" },
                { value: "party", label: "Customers" },
              ] as const
            }
            value={rank}
            onChange={setRank}
          />
        </div>
        <div className={styles.row}>
          <PeriodControl value={period} onChange={setPeriod} />
          <AsOfBadge date="2026-12-20" />
        </div>
      </Example>
      <Example title="Input · PasswordInput · Liquid button" standalone>
        <Input
          label="Email address"
          type="email"
          placeholder="you@company.com"
          autoComplete="off"
          icon={<Mail size={19} aria-hidden />}
        />
        <PasswordInput label="Password" placeholder="Use sample text" autoComplete="off" />
        <Button variant="liquid" onClick={() => setLabel("Preview only. No credentials were sent.")}>
          Sign in <ArrowRight aria-hidden size={19} />
        </Button>
        {label && <small role="status">{label}</small>}
      </Example>
      <Example title="Search · LocalRows · MoreRows · ExportButton">
        <ListPreview />
      </Example>
    </>
  );
}

export function ControlPreview() {
  return (
    <main className={styles.gallery}>
      <header className={styles.header}>
        <Brand className={styles.brand} />
        <ThemeToggle />
      </header>
      <div className={styles.intro}>
        <h1>Component library</h1>
        <p>Live Suruchi controls with sample data. Try the keyboard, change the theme or open a dialog.</p>
      </div>
      <nav aria-label="Component groups" className={styles.nav}>
        {Object.entries(sections).map(([id, name]) => (
          <a key={id} href={"#" + id}>
            {name}
          </a>
        ))}
      </nav>
      <h2 id="controls">{sections.controls}</h2>
      <div className={styles.grid}>
        <Controls />
      </div>
      <h2 id="feedback">{sections.feedback}</h2>
      <div className={styles.grid}>
        <Example title="StatusBadge · Notice · EmptyState">
          <div className={styles.row}>
            <StatusBadge tone="positive">Current</StatusBadge>
            <StatusBadge tone="negative">Overdue</StatusBadge>
          </div>
          <Notice>
            <Icon name="date" /> Updated 20 Dec 2026
          </Notice>
          <EmptyState>No invoices in this range.</EmptyState>
        </Example>
        <Example title="RowSkeleton · ReportSkeleton">
          <LoadingPreview />
          <RowSkeleton label="Loading sample rows" />
        </Example>
      </div>
      <h2 id="reports">{sections.reports}</h2>
      <div className={styles.grid}>
        <Example title="ReportHero · Stat · AgingBreakdown · AsOfBadge · OverdueStatus" wide>
          <BalancePreview />
          <div className={styles.row}>
            <AsOfBadge date="2026-12-20" compact />
            <AsOfBadge date={null} />
            <OverdueStatus value="3200" currency="INR" />
            <OverdueStatus value="0" currency="INR" variant="badge" />
          </div>
        </Example>
        <Example title="Comparison · InvoiceTrend · PurchaseMix" wide>
          <Charts />
        </Example>
        <Example title="InvoiceDisclosure · InvoiceLines" wide>
          <InvoicePreview />
        </Example>
      </div>
      <h2 id="identity">{sections.identity}</h2>
      <div className={styles.grid}>
        <Example title="Brand · Avatar · GheePour">
          <div className={styles.row}>
            <Brand className={styles.brand} />
            <Avatar name="Owner" />
            {["Lotus Stores", "Anita Rao", "Market Road", "Green Hill", "Sagar Foods"].map((name, index) => (
              <Avatar name={name} index={index} key={name} />
            ))}
          </div>
          <aside className={styles.pour}>
            <GheePour />
          </aside>
        </Example>
        <Example title="Icon">
          <div className={styles.icons}>
            {iconNames.map((name) => (
              <div key={name}>
                <Icon name={name} />
                <small>{name}</small>
              </div>
            ))}
          </div>
        </Example>
      </div>
    </main>
  );
}
