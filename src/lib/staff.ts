import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from './firebase';

// Same administrator accounts as The Bethel AMS firestore.rules (isAdmin()).
export const ADMIN_EMAILS = ['gop1@gmail.com', 'premkumartenali@gmail.com'];

export type StaffRole = 'admin' | 'teacher' | 'none';

export async function resolveStaffRole(user: User): Promise<StaffRole> {
  if (user.isAnonymous) return 'none';
  const token = await user.getIdTokenResult();
  if (token.claims.admin === true || (user.email && ADMIN_EMAILS.includes(user.email.toLowerCase()))) return 'admin';
  if (token.claims.teacher === true) return 'teacher';
  try {
    const t = await getDoc(doc(db, 'teachers', user.uid));
    if (t.exists()) {
      const d = t.data();
      const state = d.approvalState ?? '';
      if (state === 'approved' || (!['pending', 'rejected'].includes(state) && (d.isVerified === true || d.isApproved === true))) return 'teacher';
    }
  } catch {
    /* not permitted → not staff */
  }
  return 'none';
}

export function useStaffRole(user: User | null) {
  const [role, setRole] = useState<StaffRole | 'loading'>('loading');
  useEffect(() => {
    if (!user) return setRole('none');
    setRole('loading');
    resolveStaffRole(user).then(setRole).catch(() => setRole('none'));
  }, [user]);
  return role;
}
