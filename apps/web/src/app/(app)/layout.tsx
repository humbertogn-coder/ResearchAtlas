import { AppShell } from '@/components/shell/app-shell';
import { requireContext } from '@/server/context';
import { getLang } from '@/server/lang';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const context = await requireContext();
  const lang = await getLang();
  return (
    <AppShell
      user={{ displayName: context.user.displayName, email: context.user.email }}
      memberships={context.memberships.map(({ workspaceId, name, role, isDemo }) => ({ workspaceId, name, role, isDemo }))}
      activeWorkspaceId={context.active?.workspaceId ?? null}
      lang={lang}
    >
      {children}
    </AppShell>
  );
}
