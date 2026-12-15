import { countWorksByYear, publicationListQuerySchema } from '@research-atlas/domain';
import { asUser } from '@/server/db';
import { json, parseQuery, requireApiWorkspace, route } from '@/server/http';
import { getCatalogCoverage, listPublications } from '@/server/repos/publications';

/** Bibliographic records of the active workspace, newest first, with coverage numbers. */
export const GET = route(async (request) => {
  const { context, workspace } = await requireApiWorkspace();
  const query = parseQuery(request, publicationListQuerySchema);
  const { list, coverage } = await asUser(
    context.user.id,
    async (db) => ({
      list: await listPublications(db, workspace.workspaceId, query),
      coverage: await getCatalogCoverage(db, workspace.workspaceId),
    }),
    { readOnly: true },
  );
  return json({
    publications: list.publications,
    total: list.total,
    limit: query.limit,
    offset: query.offset,
    coverage: {
      records: coverage.records,
      works: coverage.works,
      withDoi: coverage.withDoi,
      unverifiedRelation: coverage.unverifiedRelation,
      worksByYear: countWorksByYear(coverage.years),
    },
  });
});
