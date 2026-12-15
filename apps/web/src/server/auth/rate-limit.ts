import 'server-only';
import { FailureLimiter } from './failure-limiter';

/**
 * The limiter for failed sign-in attempts of this process.
 *
 * Limitation: state is per process, so it does not coordinate several app
 * instances and is cleared on restart. Adequate for local use and a single
 * pilot instance; a shared store is required before scaling out
 * (see docs/threat-model.md).
 */
export const signInLimiter = new FailureLimiter();
