'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LANG_COOKIE, workspaceRoleLabels, type Lang, type WorkspaceRole } from '@research-atlas/domain';
import { uiText } from '@/lib/ui-text';
import { modules } from '@/lib/modules';
import { Popover } from '../ui/popover';

interface ShellMembership {
  workspaceId: string;
  name: string;
  role: WorkspaceRole;
  isDemo: boolean;
}

interface AppShellProps {
  user: { displayName: string; email: string };
  memberships: ShellMembership[];
  activeWorkspaceId: string | null;
  lang: Lang;
  children: ReactNode;
}

export function AppShell({ user, memberships, activeWorkspaceId, lang, children }: AppShellProps) {
  const pathname = usePathname();
  const text = uiText[lang].shell;
  const [navOpen, setNavOpen] = useState(false);
  const active = memberships.find((m) => m.workspaceId === activeWorkspaceId) ?? null;

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[224px_minmax(0,1fr)]">
      <a href="#main" className="skip-link">
        {text.skip}
      </a>

      <aside
        className={`${navOpen ? 'block' : 'hidden'} border-b border-line bg-surface lg:sticky lg:top-0 lg:block lg:h-dvh lg:overflow-y-auto lg:border-r lg:border-b-0`}
      >
        <div className="hidden h-14 items-center px-5 lg:flex">
          <Link href="/" className="text-[1.05rem] font-semibold tracking-tight">
            ResearchAtlas
          </Link>
        </div>
        <nav aria-label="Modules" className="px-3 py-3 lg:py-2">
          <ul className="space-y-0.5">
            {modules.map((module) => {
              const current = module.href === '/' ? pathname === '/' : pathname.startsWith(module.href);
              return (
                <li key={module.key}>
                  <Link
                    href={module.href}
                    aria-current={current ? 'page' : undefined}
                    onClick={() => setNavOpen(false)}
                    className={`flex items-center justify-between rounded-md border-l-[3px] px-3 py-2 text-[0.95rem] ${
                      current
                        ? 'border-accent bg-accent-soft font-semibold text-ink'
                        : 'border-transparent text-ink hover:bg-sunken'
                    }`}
                  >
                    <span>{text.modules[module.key] ?? module.label}</span>
                    {module.status === 'planned' ? <span className="text-xs font-normal text-muted">{text.planned}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link href="/search" onClick={() => setNavOpen(false)} className="mt-2 block rounded-md px-3 py-2 text-[0.95rem] hover:bg-sunken sm:hidden">
            {text.search}
          </Link>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line bg-surface px-3 lg:px-6">
          <button
            type="button"
            className="btn btn-quiet lg:hidden"
            aria-expanded={navOpen}
            aria-label={navOpen ? text.closeNav : text.openNav}
            onClick={() => setNavOpen((value) => !value)}
          >
            <span aria-hidden="true">{navOpen ? '✕' : '☰'}</span>
          </button>
          <WorkspaceSwitcher memberships={memberships} active={active} />
          <SearchBox lang={lang} />
          <div className="ml-auto flex items-center gap-1">
            <LanguageSwitch lang={lang} />
            <ThemeToggle />
            <Popover label="Notifications" trigger={<BellIcon />}>
              <div className="px-2 py-3 text-sm">
                <p className="font-medium">No notifications</p>
                <p className="mt-1 text-muted">
                  Review requests and blockers will appear here once the Projects module is built.
                </p>
              </div>
            </Popover>
            <UserMenu user={user} role={active?.role ?? null} />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 outline-none lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

function WorkspaceSwitcher({ memberships, active }: { memberships: ShellMembership[]; active: ShellMembership | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function select(workspaceId: string, close: () => void) {
    setError(null);
    const response = await fetch('/api/v1/workspaces/select', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId }),
    });
    if (!response.ok) {
      setError('Could not switch workspace.');
      return;
    }
    close();
    // Records of one workspace do not exist in another: return to Home.
    router.push('/');
    router.refresh();
  }

  return (
    <Popover
      label={`Workspace: ${active?.name ?? 'none'}. Switch workspace`}
      align="start"
      triggerClassName="btn max-w-[46vw] lg:max-w-xs"
      trigger={
        <>
          <span className="truncate">{active?.name ?? 'No workspace'}</span>
          <span aria-hidden="true" className="text-muted">
            ▾
          </span>
        </>
      }
    >
      {(close) => (
        <div>
          <p className="px-2 pt-1 pb-2 text-xs text-muted">Your workspaces</p>
          <ul>
            {memberships.map((membership) => {
              const current = membership.workspaceId === active?.workspaceId;
              return (
                <li key={membership.workspaceId}>
                  <button
                    type="button"
                    aria-current={current ? 'true' : undefined}
                    onClick={() => (current ? close() : select(membership.workspaceId, close))}
                    className={`w-full rounded-md px-2 py-2 text-left text-sm hover:bg-sunken ${current ? 'bg-accent-soft' : ''}`}
                  >
                    <span className="block font-medium">{membership.name}</span>
                    <span className="block text-xs text-muted">
                      {workspaceRoleLabels[membership.role]}
                      {current ? ', current workspace' : ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {memberships.length === 0 ? <p className="px-2 py-2 text-sm text-muted">You do not belong to a workspace yet.</p> : null}
          {error ? (
            <p role="alert" className="px-2 py-1 text-sm text-danger">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </Popover>
  );
}

function SearchBox({ lang }: { lang: Lang }) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <form action="/search" role="search" className="hidden min-w-0 flex-1 sm:block sm:max-w-sm">
      <label htmlFor="global-search" className="sr-only">
        {lang === 'es' ? 'Buscar en este espacio de trabajo' : 'Search this workspace'}
      </label>
      <input
        ref={inputRef}
        id="global-search"
        name="q"
        type="search"
        minLength={2}
        maxLength={120}
        placeholder={lang === 'es' ? 'Buscar conceptos y lecciones (tecla /)' : 'Search concepts and lessons (press /)'}
        className="field"
      />
    </form>
  );
}

/**
 * Switches the interface and lesson language between English and Spanish.
 * The choice is kept in a cookie and the page is re-rendered on the server.
 */
function LanguageSwitch({ lang }: { lang: Lang }) {
  const router = useRouter();
  const text = uiText[lang].shell;
  const next: Lang = lang === 'en' ? 'es' : 'en';
  function toggle() {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next;
    router.refresh();
  }
  return (
    <button
      type="button"
      className="btn btn-quiet text-sm font-semibold"
      onClick={toggle}
      aria-label={`${text.switchToShort}, ${text.switchTo}`}
      title={text.switchTo}
      data-testid="language-switch"
      lang={next}
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" className="mr-1">
        <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
        <path d="M1.5 8h13M8 1.5c2 2 2 11 0 13M8 1.5c-2 2-2 11 0 13" fill="none" stroke="currentColor" strokeWidth="1.1" />
      </svg>
      {text.switchToShort}
    </button>
  );
}

function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const current =
      root.dataset.theme ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = current === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    document.cookie = `ra_theme=${next}; path=/; max-age=31536000; samesite=lax`;
    window.dispatchEvent(new Event('ra-theme-change'));
  }
  return (
    <button type="button" className="btn btn-quiet" onClick={toggle} aria-label="Switch between light and dark theme">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
        <circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M9 2a7 7 0 0 1 0 14z" fill="currentColor" />
      </svg>
    </button>
  );
}

function UserMenu({ user, role }: { user: { displayName: string; email: string }; role: WorkspaceRole | null }) {
  const router = useRouter();
  async function signOut() {
    await fetch('/api/v1/auth/logout', { method: 'POST' });
    router.replace('/login');
    router.refresh();
  }
  const initials = user.displayName
    .replace(/\(.*?\)/g, '')
    .split(/\s+/)
    .filter((part) => /^[A-Za-z]/.test(part) && !part.endsWith('.'))
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');

  return (
    <Popover
      label={`${initials || '?'}, account menu for ${user.displayName}`}
      triggerClassName="grid h-9 w-9 place-items-center rounded-full border border-line-strong bg-sunken text-sm font-semibold hover:border-accent"
      trigger={<span aria-hidden="true">{initials || '?'}</span>}
    >
      <div className="px-2 py-2 text-sm">
        <p className="font-medium">{user.displayName}</p>
        <p className="break-all text-muted">{user.email}</p>
        {role ? <p className="mt-1 text-muted">Role here: {workspaceRoleLabels[role]}</p> : null}
      </div>
      <div className="border-t border-line pt-2">
        <button type="button" className="btn btn-quiet w-full justify-start" onClick={signOut}>
          Sign out
        </button>
      </div>
    </Popover>
  );
}

function BellIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M4.5 13V8a4.5 4.5 0 0 1 9 0v5l1.5 1.5h-12z" strokeLinejoin="round" />
      <path d="M7.5 16h3" strokeLinecap="round" />
    </svg>
  );
}
