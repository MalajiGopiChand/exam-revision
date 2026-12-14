import { Link } from 'react-router-dom';
import { Cross } from '../components/Illustrations';
export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-navy-950 p-6 text-center text-ivory">
      <div>
        <Cross className="mx-auto h-12 w-12 text-gold-400" />
        <h1 className="mt-4 text-5xl font-bold">Page not found</h1>
        <p className="mt-2 text-ivory/60">“Seek, and ye shall find” — but not this page.</p>
        <Link to="/" className="btn-gold mt-6">Go home</Link>
      </div>
    </div>
  );
}
