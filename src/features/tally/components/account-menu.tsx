import { reportRoot } from "../report-cache";
import { Moon, Sun, RefreshCw, LogOut, UserPlus } from "lucide-react";
import { switchColorScheme } from "@/components/theme/theme-transition";
import { nextColorScheme, subscribeToColorScheme } from "@/components/theme/theme-store";
import dynamic from "next/dynamic";
import { useRef, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { signOut } from "@/lib/auth/actions";
import { Avatar } from "@/components/ui/avatar";

const CreateUserModal = dynamic(() =>
  import("./create-user-modal").then((module) => module.CreateUserModal),
);

export function Account({ username }: { username: string }) {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const client = useQueryClient();
  const nextMode = useSyncExternalStore(subscribeToColorScheme, nextColorScheme, () => "dark" as const);
  return (
    <div
      className="account"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (open && e.key === "Escape") {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button ref={trigger} className="owner" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Avatar name={username} />
        <b title={username}>{username}</b>
      </button>
      {open && (
        <div className="account-menu">
          <button
            type="button"
            onClick={(event) => {
              switchColorScheme(nextMode, event.currentTarget);
              setOpen(false);
              trigger.current?.focus();
            }}
          >
            {nextMode === "light" ? <Sun aria-hidden /> : <Moon aria-hidden />}
            {nextMode === "light" ? "Light mode" : "Dark mode"}
          </button>
          <button
            onClick={() => {
              setOpen(false);
              void client.invalidateQueries({ queryKey: reportRoot });
            }}
          >
            <RefreshCw aria-hidden /> Refresh reports
          </button>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setOpen(false);
              trigger.current?.focus();
              setCreating(true);
            }}
          >
            <UserPlus aria-hidden /> Create user
          </button>
          <form
            action={async () => {
              await client.cancelQueries();
              client.clear();
              await signOut();
            }}
          >
            <button className="sign-out" type="submit">
              <LogOut aria-hidden /> Sign out
            </button>
          </form>
        </div>
      )}
      {creating && <CreateUserModal onClose={() => setCreating(false)} />}
    </div>
  );
}
