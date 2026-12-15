import type { Metadata } from 'next';
import {
  canCurateContent,
  canManageMembers,
  canReviewContent,
  isFullMember,
  memberRightsAreFixed,
  workspaceRoleLabels,
} from '@research-atlas/domain';
import { MemberRights } from '@/components/settings/member-rights';
import { DemoNotice, EmptyState } from '@/components/ui/status';
import { requireContext } from '@/server/context';
import { asUser } from '@/server/db';
import { listMembers } from '@/server/repos/members';

export const metadata: Metadata = { title: 'Settings' };

const NOT_BUILT = [
  'Inviting people and removing members',
  'Changing a member’s role',
  'Workspace policies, integrations and data export',
];

export default async function SettingsPage() {
  const context = await requireContext();
  const workspace = context.active;

  if (!workspace) {
    return (
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <div className="mt-6">
          <EmptyState title="You are not a member of any workspace" />
        </div>
      </div>
    );
  }

  const fullMember = isFullMember(workspace.role);
  const manages = canManageMembers(workspace.role);
  const members = fullMember
    ? await asUser(context.user.id, (db) => listMembers(db, workspace.workspaceId), { readOnly: true })
    : [];

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="mt-2 text-lg text-muted">{workspace.name}</p>
      {workspace.isDemo ? (
        <div className="mt-4">
          <DemoNotice />
        </div>
      ) : null}

      <section aria-labelledby="members-heading" className="mt-8">
        <h2 id="members-heading" className="text-xl font-semibold">
          Members and content rights
        </h2>
        <p className="mt-2 max-w-[70ch] text-muted">
          Reviewers mark concepts, links and lessons as reviewed and check citations. Curators write and edit them. The
          principal investigator does both by role; other members only when designated here. Guests can do neither.
        </p>
        <p className="mt-2 max-w-[70ch] text-muted">
          {manages
            ? 'You can designate members because you are the owner, an admin or the principal investigator. A change takes effect at once and is recorded in the audit log with your name, including when you designate yourself.'
            : 'The owner, an admin or the principal investigator of the workspace decides who reviews and curates.'}
        </p>

        {!fullMember ? (
          <div className="mt-6">
            <EmptyState title="The member list is visible to members of the workspace">
              You are a guest here. You can read what was shared with guests in Learn.
            </EmptyState>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left" data-testid="members-table">
              <caption className="sr-only">Members of {workspace.name} and their content rights</caption>
              <thead>
                <tr className="border-b border-line-strong text-sm text-muted">
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Member
                  </th>
                  <th scope="col" className="py-2 pr-4 font-medium">
                    Role
                  </th>
                  <th scope="col" className="py-2 font-medium">
                    Content rights
                  </th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const fixed = memberRightsAreFixed(member.role);
                  const reviews = canReviewContent(member.role, member.canReview);
                  const curates = canCurateContent(member.role, member.canCurate);
                  return (
                    <tr key={member.userId} className="border-b border-line align-top">
                      <th scope="row" className="py-3 pr-4 font-medium">
                        {member.displayName}
                        {member.userId === context.user.id ? <span className="font-normal text-muted"> (you)</span> : null}
                        {member.careerStage ? <span className="block text-sm font-normal text-muted">{member.careerStage}</span> : null}
                      </th>
                      <td className="py-3 pr-4">{workspaceRoleLabels[member.role]}</td>
                      <td className="py-3">
                        {fixed === 'by_role' ? (
                          <span>Reviews and curates by role</span>
                        ) : fixed === 'guest' ? (
                          <span className="text-muted">None. Guests cannot review or curate.</span>
                        ) : manages ? (
                          <MemberRights
                            userId={member.userId}
                            name={member.displayName}
                            canReview={member.canReview}
                            canCurate={member.canCurate}
                          />
                        ) : (
                          <span className={reviews || curates ? '' : 'text-muted'}>
                            {reviews && curates ? 'Reviews and curates' : reviews ? 'Reviews' : curates ? 'Curates' : 'None'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="not-built-heading" className="mt-10 max-w-2xl">
        <h2 id="not-built-heading" className="text-lg font-semibold">
          Not built yet
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
          {NOT_BUILT.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm text-muted">Memberships and roles are still set in the database. See docs/roadmap.md in the repository.</p>
      </section>
    </div>
  );
}
