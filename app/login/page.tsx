import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6">
        <h1 className="text-lg font-semibold text-ink">ToDo ガントチャート</h1>
        <p className="mt-2 text-sm text-muted">パスコードを入力して続行してください</p>
        <div className="mt-6">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
