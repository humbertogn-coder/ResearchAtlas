import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { LANG_COOKIE, parseLang, type Lang } from '@research-atlas/domain';

/** The reader's interface and content language, from the ra_lang cookie. English when unset. */
export const getLang = cache(async (): Promise<Lang> => parseLang((await cookies()).get(LANG_COOKIE)?.value));
