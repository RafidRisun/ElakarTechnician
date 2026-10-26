import { AdminShell } from '@/components/admin/shell';
import { AdminProvider } from '@/context/admin-context';
export default function AdminLayout() { return <AdminProvider><AdminShell /></AdminProvider>; }
