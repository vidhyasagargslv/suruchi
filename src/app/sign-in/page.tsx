import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getReportingSession } from "@/lib/auth/reporting-access";
import { SignInForm } from "./form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

export default async function SignInPage() {
  const session = await getReportingSession();
  if (session.status === "ok") redirect("/dashboard");

  return <SignInForm />;
}
