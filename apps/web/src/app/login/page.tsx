import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getContext } from '@/server/context';
import { isProduction } from '@/server/config';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

const DEMO_ACCOUNTS = [
  { email: 'student.north@atlas-demo.example', note: 'Member of the materials demo workspace' },
  { email: 'pi.north@atlas-demo.example', note: 'Principal investigator of the materials demo workspace' },
  { email: 'visitor@atlas-demo.example', note: 'Guest in the materials workspace, member of the biophysics one' },
  { email: 'pi.harbor@atlas-demo.example', note: 'Principal investigator of the biophysics demo workspace' },
];

export default async function LoginPage() {
  if (await getContext()) redirect('/');
  const showDemoHelp = !isProduction() || process.env.ATLAS_SHOW_DEMO_HELP === 'true';

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-5xl items-center gap-12 px-6 py-12 md:grid-cols-[1fr_22rem]">
      <section>
        <p className="text-lg font-semibold text-accent">ResearchAtlas</p>
        <h1 className="mt-6 max-w-[18ch] font-serif text-4xl leading-tight font-semibold md:text-5xl">
          Where a lab keeps what it knows.
        </h1>
        <p className="mt-5 max-w-[52ch] text-lg text-muted">
          Lessons, concepts and the links between them, scoped to each research group. This build covers learning; history,
          projects and compute are on the roadmap.
        </p>
        <p className="mt-8 max-w-[52ch] rounded-md border border-line bg-surface px-4 py-3 text-sm text-muted">
          Development build. Everything you will see after signing in is synthetic demo data. Do not enter real research
          data here.
        </p>
      </section>

      <section className="panel p-6" aria-labelledby="sign-in-heading">
        <h2 id="sign-in-heading" className="text-xl font-semibold">
          Sign in
        </h2>
        <LoginForm />
        {showDemoHelp ? (
          <details className="mt-6 border-t border-line pt-4 text-sm">
            <summary className="cursor-pointer font-medium">Demo accounts for local development</summary>
            <p className="mt-3 text-muted">
              All demo accounts share one password: the value of <code className="font-mono">DEMO_USER_PASSWORD</code> in
              the <code className="font-mono">.env</code> file at the repository root.
            </p>
            <ul className="mt-3 space-y-2">
              {DEMO_ACCOUNTS.map((account) => (
                <li key={account.email}>
                  <span className="font-mono text-[0.82rem] break-all">{account.email}</span>
                  <br />
                  <span className="text-muted">{account.note}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>
    </main>
  );
}
