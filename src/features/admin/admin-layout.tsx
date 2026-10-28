/**
 * Mounts the separate administrator session and shell around Course Studio routes.
 * Provider account state continues to live in its independent application-level context.
 */
import { AdminShell } from "@/features/admin/components/shell";
import { AdminProvider } from "@/features/admin/admin-session";
export default function AdminLayout() {
  return (
    <AdminProvider>
      <AdminShell />
    </AdminProvider>
  );
}
