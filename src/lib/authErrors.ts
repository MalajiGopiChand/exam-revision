/** Turns Firebase errors into messages a student (or the admin setting things up) can act on. */
export function describeStartError(err: unknown): string {
  const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
  const message = err instanceof Error ? err.message : String(err ?? '');
  const text = `${code} ${message}`;

  if (/admin-restricted-operation|operation-not-allowed|ADMIN_ONLY_OPERATION|OPERATION_NOT_ALLOWED/i.test(text)) {
    return 'Student sign-in is not switched on yet. Teacher/admin: open Firebase Console → Authentication → Sign-in method and enable “Anonymous”. Also check Authentication → Settings → User actions → “Enable create (sign-up)”.';
  }
  if (/network-request-failed|Failed to fetch|unavailable/i.test(text)) {
    return 'Could not reach the server. Check your internet connection and try again.';
  }
  if (/permission-denied|insufficient permissions/i.test(text)) {
    return 'Your profile could not be saved because the database rules are not updated yet. Teacher/admin: deploy firestore.rules from the exam-revision repository.';
  }
  if (/api-key|API_KEY|referer|referrer/i.test(text)) {
    return 'This website address is not allowed to use the Firebase API key. Teacher/admin: add this domain in Google Cloud Console → Credentials → API key restrictions, and in Firebase → Authentication → Settings → Authorized domains.';
  }
  if (/too-many-requests/i.test(text)) return 'Too many attempts from this device. Please wait a minute and try again.';
  if (code.startsWith('auth/') || code) return `Could not start your session (${code}). Please try again or tell your teacher.`;
  return message || 'Something went wrong. Please try again.';
}
