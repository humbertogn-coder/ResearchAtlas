import { loginInputSchema } from '@research-atlas/domain';
import { clientAddress } from '@/server/auth/failure-limiter';
import { verifyLogin } from '@/server/auth/login';
import { createSession } from '@/server/auth/session';
import { trustedClientAddressHeader } from '@/server/config';
import { ApiError, json, parseBody, route } from '@/server/http';

export const POST = route(async (request) => {
  const { email, password } = await parseBody(request, loginInputSchema);
  const result = await verifyLogin(email, password, clientAddress(request.headers, trustedClientAddressHeader()));
  if (!result.ok) {
    if (result.reason === 'rate_limited') {
      throw new ApiError('rate_limited', 'Too many failed sign-in attempts. Wait 15 minutes and try again.');
    }
    throw new ApiError('unauthenticated', 'The email or password is not correct.');
  }
  await createSession({ userId: result.userId, email: result.email });
  return json({ user: { id: result.userId, email: result.email } });
});
