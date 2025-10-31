"use client";

import { useEffect } from "react";
import { useRouter, useParams } from "next/navigation";

export default function JoinPage() {
  const router = useRouter();
  const params = useParams();
  const code = params?.code as string;

  useEffect(() => {
    if (code) {
      // Redirect to home page with the invite code in the URL hash
      // The home page will detect this and auto-fill the invite code
      router.push(`/?invite=${code.toUpperCase()}`);
    } else {
      // No code provided, redirect to home
      router.push("/");
    }
  }, [code, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[color:var(--bg-primary)] px-4">
      <div className="w-full max-w-md rounded-3xl border border-[color:var(--card-border)] bg-[color:var(--card)] p-8 text-center shadow-[0_25px_60px_rgba(0,0,0,0.1)] backdrop-blur-sm">
        <div className="mb-4 animate-pulse">
          <div className="mb-4 text-6xl">🎮</div>
          <h1 className="mb-2 text-2xl font-bold text-[color:var(--text-primary)]">
            Joining game…
          </h1>
          <p className="text-[color:var(--text-secondary)]">
            Redirecting you to Onchain Checkers
          </p>
        </div>
      </div>
    </div>
  );
}
