import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { browserLocalPersistence, sendPasswordResetEmail, setPersistence, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { Loader2, LockKeyhole } from 'lucide-react';
import { auth } from '../../lib/firebase';
import { useSession } from '../../lib/session';
import { resolveStaffRole } from '../../lib/staff';
import { Brand } from '../../components/Layout';

export default function StaffLogin() {
  const { user, isStaffUser } = useSession();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'error' | 'info'; text: string } | null>(null);

  if (user && isStaffUser && !busy) return <Navigate to="/staff" replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await setPersistence(auth, browserLocalPersistence);
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const role = await resolveStaffRole(cred.user);
      if (role === 'none') {
        await signOut(auth);
        setMsg({ kind: 'error', text: 'This account is not an approved teacher or administrator.' });
        return;
      }
      navigate('/staff', { replace: true });
    } catch {
      setMsg({ kind: 'error', text: 'Incorrect email or password.' });
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    if (!email.trim()) return setMsg({ kind: 'error', text: 'Enter your email first, then press “Forgot password”.' });
    await sendPasswordResetEmail(auth, email.trim()).catch(() => undefined);
    setMsg({ kind: 'info', text: 'If that account exists, a reset link has been sent to the email.' });
  };

  return (
    <div className="grid min-h-screen place-items-center bg-navy-950 p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
        <div className="mb-6 flex justify-center"><Brand light /></div>
        <form onSubmit={onSubmit} className="card p-7">
          <div className="mb-5 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-gold-100 text-gold-700"><LockKeyhole className="h-5 w-5" /></span>
            <div><h1 className="text-2xl font-bold">Teacher & Admin</h1><p className="text-xs text-navy-700/60">Use your Bethel AMS staff account</p></div>
          </div>
          <label className="label" htmlFor="em">Email</label>
          <input id="em" type="email" className="input" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <label className="label mt-4" htmlFor="pw">Password</label>
          <input id="pw" type="password" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {msg && <p className={`mt-3 rounded-lg px-3 py-2 text-sm ${msg.kind === 'error' ? 'bg-red-50 text-red-700' : 'bg-navy-100 text-navy-800'}`}>{msg.text}</p>}
          <button className="btn-navy mt-6 w-full" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}</button>
          <button type="button" onClick={reset} className="mt-3 w-full text-center text-xs font-medium text-navy-700 hover:underline">Forgot password?</button>
          {user?.isAnonymous && <p className="mt-4 text-center text-[11px] text-navy-700/60">Signing in will end the student practice session on this browser.</p>}
        </form>
      </motion.div>
    </div>
  );
}
