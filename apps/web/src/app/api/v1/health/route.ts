import { json, route } from '@/server/http';

// Liveness only: confirms the process answers. It deliberately reveals nothing
// about the database, versions or configuration.
export const GET = route(async () => json({ status: 'ok' }));
