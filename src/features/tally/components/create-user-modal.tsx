"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CircleCheck, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, PasswordInput } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { createUser } from "@/lib/auth/create-user";
import { unknownOutcome, type CreateUserResult } from "@/lib/auth/user-provisioning";
import "./create-user-modal.css";

export function CreateUserModal({ onClose }: { onClose: () => void }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<CreateUserResult | null>(null);
  const busy = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLButtonElement>(null);
  const field = result?.status === "error" ? result.field : undefined;
  const finished = result?.status === "created" || result?.status === "unknown";

  useEffect(() => {
    if (finished) done.current?.focus();
    else if (!result || field) form.current?.querySelector<HTMLInputElement>(`input[name="${field ?? "email"}"]`)?.focus();
  }, [field, finished, result]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    const data = new FormData(event.currentTarget);
    busy.current = true;
    setPending(true);
    setResult(null);
    try {
      setResult(await createUser(data));
    } catch {
      setResult(unknownOutcome);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <Modal title="Create user" onClose={onClose} busy={pending}>
      {finished ? (
        <div className="create-user">
          {result.status === "created" ? (
            <p role="status"><CircleCheck aria-hidden /> Account created. The new user can sign in now.</p>
          ) : (
            <p role="alert">{result.message}</p>
          )}
          <Button ref={done} variant="dark" onClick={onClose}>Done</Button>
        </div>
      ) : (
        <form ref={form} className="create-user" onSubmit={submit} aria-busy={pending}>
          <p>This user will be able to view all reports and create other users.</p>
          <Input
            label="Email address"
            name="email"
            type="email"
            autoComplete="off"
            placeholder="name@company.com"
            icon={<Mail aria-hidden />}
            maxLength={254}
            required
            readOnly={pending}
            aria-invalid={field === "email"}
            aria-describedby={field === "email" ? "create-user-error" : undefined}
          />
          <PasswordInput
            label="Password"
            name="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            minLength={8}
            maxLength={1024}
            required
            readOnly={pending}
            aria-invalid={field === "password"}
            aria-describedby={field === "password" ? "create-user-error" : undefined}
          />
          {result?.status === "error" && <p id="create-user-error" role="alert">{result.message}</p>}
          <div className="create-user-actions">
            <Button disabled={pending} onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="dark" disabled={pending}>
              {pending ? "Creating…" : "Create user"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
