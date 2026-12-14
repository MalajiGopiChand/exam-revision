import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { useSession } from '../lib/session';
import { useScorecard } from '../lib/studentData';
import { AnswerReview } from '../components/AnswerReview';
import { EmptyState, PageTitle, Spinner } from '../components/Layout';

export default function ReviewPage() {
  const { attemptId } = useParams();
  const { user } = useSession();
  const { card, state } = useScorecard(user?.uid, attemptId);
  if (state === 'loading') return <Spinner />;
  if (!card) return <EmptyState title="Answers not found" />;
  return (
    <div className="mx-auto max-w-4xl">
      <Link to={`/scorecard/${card.attemptId}`} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-navy-700"><ArrowLeft className="h-4 w-4" /> Back to scorecard</Link>
      <PageTitle eyebrow={`Lesson ${card.lessonNumber} · Attempt ${card.attemptNumber}`} title="Answer review">
        {card.lessonTitle} — {card.obtained}/{card.maxMarks} marks. Read each explanation, then retake the test.
      </PageTitle>
      <AnswerReview card={card} />
      <div className="mt-8 flex justify-center"><Link to={`/lessons/${card.lessonId}/test`} className="btn-gold"><RotateCcw className="h-4 w-4" /> Retake test</Link></div>
    </div>
  );
}
