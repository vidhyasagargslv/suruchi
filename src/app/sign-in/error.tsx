"use client";

import { Button } from "@/components/ui/button";
import styles from "./sign-in.module.css";

export default function SignInError({ retry }: { retry: () => void }) {
  return (
    <div className={styles.form}>
      <p className={styles.error} role="alert">Couldn’t load the sign-in form. Check your connection and try again.</p>
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}
