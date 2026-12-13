import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import type { ZodType } from 'zod';
import type { ApiErrorBody, ApiErrorCode } from '@research-atlas/domain';
import { appOrigin } from './config';
import { getContext, type Membership, type RequestContext } from './context';

const STATUS: Record<ApiErrorCode, number> = {
  bad_request: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  internal_error: 500,
};

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export function json<T>(data: T, status = 200): NextResponse<T> {
  return NextResponse.json(data, { status });
}

function errorResponse(code: ApiErrorCode, message: string, details?: unknown): NextResponse<ApiErrorBody> {
  return NextResponse.json({ error: { code, message, ...(details === undefined ? {} : { details }) } }, { status: STATUS[code] });
}

type Handler<P> = (request: NextRequest, context: { params: Promise<P> }) => Promise<Response>;

/**
 * Wraps a route handler with the cross-cutting rules of /api/v1:
 * consistent error bodies, same-origin enforcement for state-changing methods
 * and no leaking of internal error messages.
 */
export function route<P = Record<string, never>>(handler: Handler<P>): Handler<P> {
  return async (request, context) => {
    try {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) assertSameOrigin(request);
      return await handler(request, context);
    } catch (error) {
      if (error instanceof ApiError) return errorResponse(error.code, error.message, error.details);
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'api.unhandled_error',
          method: request.method,
          path: request.nextUrl.pathname,
          message: error instanceof Error ? error.message : String(error),
        }),
      );
      return errorResponse('internal_error', 'Something went wrong on the server.');
    }
  };
}

/**
 * CSRF defense for cookie-authenticated requests: a state-changing request
 * must carry an Origin header that matches this deployment.
 */
function assertSameOrigin(request: NextRequest): void {
  const origin = request.headers.get('origin');
  if (!origin) throw new ApiError('forbidden', 'State-changing requests must include an Origin header.');
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new ApiError('forbidden', 'Invalid Origin header.');
  }
  const sameAsConfigured = origin === appOrigin();
  const sameAsHost = originHost === request.headers.get('host');
  if (!sameAsConfigured && !sameAsHost) {
    throw new ApiError('forbidden', 'Cross-origin requests are not allowed.');
  }
}

export async function requireApiContext(): Promise<RequestContext> {
  const context = await getContext();
  if (!context) throw new ApiError('unauthenticated', 'Sign in to continue.');
  return context;
}

export async function requireApiWorkspace(): Promise<{ context: RequestContext; workspace: Membership }> {
  const context = await requireApiContext();
  if (!context.active) throw new ApiError('forbidden', 'You are not a member of any workspace.');
  return { context, workspace: context.active };
}

export async function parseBody<T>(request: NextRequest, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiError('bad_request', 'The request body must be valid JSON.');
  }
  return parse(raw, schema);
}

export function parseQuery<T>(request: NextRequest, schema: ZodType<T>): T {
  return parse(Object.fromEntries(request.nextUrl.searchParams), schema);
}

function parse<T>(raw: unknown, schema: ZodType<T>): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(
      'bad_request',
      'The request is not valid.',
      result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }
  return result.data;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Path ids that are not UUIDs cannot exist; answer 404 without touching the database. */
export function requireUuid(value: string): string {
  if (!UUID.test(value)) throw new ApiError('not_found', 'Not found.');
  return value.toLowerCase();
}
