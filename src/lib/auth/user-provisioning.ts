export type CreateUserResult =
  | { status: "created" }
  | { status: "error"; message: string; field?: "email" | "password" }
  | { status: "unknown"; message: string };

type Credentials = { email: string; password: string };
type Create = (credentials: Credentials) => Promise<{
  data: { user: { id: string } | null };
  error: { code?: string; status?: number } | null;
}>;

export const unknownOutcome = {
  status: "unknown",
  message: "The result could not be confirmed. Check the Supabase user list before trying again.",
} as const;

export async function provisionUser(form: FormData, create: Create): Promise<CreateUserResult> {
  if (!(form instanceof FormData)) return { status: "error", message: "Invalid account details." };
  const address = form.get("email");
  const email = typeof address === "string" ? address.trim() : "";
  const password = form.get("password");
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
    return { status: "error", field: "email", message: "Enter a valid email address." };
  }
  if (typeof password !== "string" || password.length < 8 || password.length > 1024 || !password.trim()) {
    return { status: "error", field: "password", message: "Use a password with at least 8 characters." };
  }

  try {
    // Only accept credentials. Never forward caller-supplied roles or metadata.
    const { data, error } = await create({ email, password });
    if (!error) return data.user?.id ? { status: "created" } : unknownOutcome;
    if (error.code === "email_exists" || error.code === "user_already_exists") {
      return { status: "error", field: "email", message: "An account already uses this email address." };
    }
    if (error.code === "email_address_invalid") {
      return { status: "error", field: "email", message: "Enter a valid email address." };
    }
    if (error.code === "weak_password") {
      return { status: "error", field: "password", message: "Choose a stronger password." };
    }
    if (error.status === 429) return { status: "error", message: "Too many attempts. Try again later." };
    if (!error.status || error.status >= 500) return unknownOutcome;
    return { status: "error", message: "Could not create the account. Check the details or contact support." };
  } catch {
    return unknownOutcome;
  }
}
