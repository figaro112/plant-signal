import { lookup, t } from '../i18n';

/** An expected error. `code` is a server error code or one of the app's own. */
export class AppError extends Error {
  constructor(
    readonly code: string,
    readonly detail = '',
    readonly status = 0,
  ) {
    super(detail || code);
  }
}

/** Text for people: from en.json, else the server's own message. */
export function messageFor(error: unknown): string {
  if (error instanceof AppError) return lookup(`error.${error.code}`) ?? (error.detail || t('error.unknown'));
  console.error(error);
  return t('error.unknown');
}
