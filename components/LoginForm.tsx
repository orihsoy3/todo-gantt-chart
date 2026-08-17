"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LoginForm() {
  const router = useRouter();
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!passcode || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ passcode }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(body?.error ?? "ログインに失敗しました");
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setError("ネットワークエラーが発生しました");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-sm text-muted">パスコード</span>
        <input
          type="password"
          name="passcode"
          autoComplete="current-password"
          value={passcode}
          disabled={isSubmitting}
          onChange={(event) => setPasscode(event.target.value)}
          className="h-11 w-full rounded-xl border border-line bg-surface-2 px-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
          placeholder="パスコードを入力"
          required
        />
      </label>

      {error && (
        <p className="text-sm text-warn" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isSubmitting || !passcode}
        className="h-11 w-full rounded-xl bg-accent px-4 text-sm font-medium text-on-accent disabled:opacity-50"
      >
        {isSubmitting ? "確認中…" : "入室する"}
      </button>
    </form>
  );
}
