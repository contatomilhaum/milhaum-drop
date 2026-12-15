import { redirect } from "next/navigation";
import { AuthEntryForm } from "@/components/auth/AuthEntryForm";
import { getServerSession } from "@/lib/auth/require-session";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getServerSession();
  if (session) {
    redirect("/");
  }

  const params = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <AuthEntryForm initialMode="login" oauthErrorCode={params.error ?? null} />
    </main>
  );
}
