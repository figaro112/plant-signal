import { t } from '../i18n';

// Same rules as the backend. Each returns an error text, or null when the value is fine.
export const checkEmail = (email: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? null : t('error.emailInvalid'));

export function checkNewPassword(password: string, repeated: string) {
  if (password.length < 8) return t('error.passwordShort');
  return password === repeated ? null : t('error.passwordMismatch');
}
