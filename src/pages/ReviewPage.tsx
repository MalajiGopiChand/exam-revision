import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { useScorecard } from '../lib/studentData';
import { useI18n } from '../lib/i18n';
import { AnswerReview } from '../components/AnswerReview';
import { EmptyState, PageTitle, Spinner } from '../components/Layout';

export default function ReviewPage() {
  const { attemptId } = useParams();
  const { card, state } = useScorecard(attemptId);
  const { tr } = useI18n();
  if (state === 'loading') return <Spinner />;
  if (!card) return <EmptyState title="Answers not found" />;
  return (
    <div className="mx-auto max-w-4xl">
      <Link to={`/scorecard/${card.attemptId}`} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-navy-700"><ArrowLeft className="h-4 w-4" /> {tr('Back to scorecard', 'స్కోర్‌కార్డ్‌కు')}</Link>
      <PageTitle eyebrow={tr(`Lesson ${card.lessonNumber} · Attempt ${card.attemptNumber}`, `పాఠం ${card.lessonNumber} · ప్రయత్నం ${card.attemptNumber}`)} title={tr('Answer review', 'జవాబుల సమీక్ష')}>
        {tr(card.lessonTitle, card.lessonTitleTe)} — {card.obtained}/{card.maxMarks}. {tr('Read each explanation, then retake the test.', 'ప్రతి వివరణ చదివి, మళ్ళీ టెస్ట్ రాయండి.')}
      </PageTitle>
      <AnswerReview card={card} />
      <div className="mt-8 flex justify-center"><Link to={`/lessons/${card.lessonId}/test`} className="btn-gold"><RotateCcw className="h-4 w-4" /> {tr('Retake test', 'మళ్ళీ రాయి')}</Link></div>
    </div>
  );
}
