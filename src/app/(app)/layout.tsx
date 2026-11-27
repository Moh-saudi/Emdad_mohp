import { requireAuth } from "@/lib/auth-server";
import AppShell from "@/components/AppShell";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();

  return (
    <AppShell
      user={{
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        customPermissions: user.customPermissions,
      }}
    >
      {children}
    </AppShell>
  );
}
