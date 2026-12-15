import { redirect } from "next/navigation";
import { AuthEntryForm } from "@/components/auth/AuthEntryForm";
import { getServerSession } from "@/lib/auth/require-session";

export default async function CadastroPage() {
  const session = await getServerSession();
  if (session) {
    redirect("/");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-8">
      <AuthEntryForm initialMode="register" />
    </main>
  );
}
