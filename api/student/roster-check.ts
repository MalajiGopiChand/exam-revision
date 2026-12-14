import { FieldValue } from 'firebase-admin/firestore';
import { adminDb, handler, HttpError, verifyUser } from '../_lib/admin.js';

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Compares the student's name + roll number with the private roster (bibleAcademyRoster/{ROLL}).
 * Only a true/false flag is stored; the roster itself never leaves the server.
 * A match does NOT verify identity — teachers still verify — it only helps them.
 */
export default handler(async (req) => {
  const user = await verifyUser(req);
  const db = adminDb();
  const ref = db.collection('bibleAcademyStudents').doc(user.uid);
  const profile = await ref.get();
  if (!profile.exists) throw new HttpError(404, 'Profile not found.');
  const roll = String(profile.get('rollNumber') ?? '').toUpperCase().replace(/\s+/g, '');
  const entry = roll ? await db.collection('bibleAcademyRoster').doc(roll).get() : null;
  const rosterMatched = !!entry?.exists && norm(entry.get('studentName')) === norm(profile.get('studentName'));
  await ref.update({
    rosterMatched,
    rosterAvailable: !!entry?.exists,
    rosterCheckedAt: FieldValue.serverTimestamp(),
    ...(rosterMatched && entry?.get('className') ? { className: String(entry.get('className')) } : {}),
  });
  return { rosterMatched };
});
