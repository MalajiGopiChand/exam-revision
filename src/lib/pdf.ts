import type { Scorecard } from '../../shared/types';
import { CATEGORY_LABELS } from '../../shared/types';
import { formatDateTime, formatDuration } from './format';

const NAVY: [number, number, number] = [11, 26, 61];
const GOLD: [number, number, number] = [207, 160, 60];

async function loadPdf() {
  const [{ jsPDF }, autoTable] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  return { jsPDF, autoTable: autoTable.default };
}

function header(pdf: import('jspdf').jsPDF, subtitle: string) {
  const w = pdf.internal.pageSize.getWidth();
  pdf.setFillColor(...NAVY);
  pdf.rect(0, 0, w, 30, 'F');
  pdf.setFillColor(...GOLD);
  pdf.rect(0, 30, w, 1.5, 'F');
  pdf.setTextColor(233, 207, 143);
  pdf.setFont('times', 'bold');
  pdf.setFontSize(18);
  pdf.text('BETHEL BIBLE ACADEMY', 14, 14);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(9);
  pdf.setTextColor(251, 248, 241);
  pdf.text('THE BETHEL CHURCH – VIJAYAWADA  ·  Senior Sunday School – Exam Revision', 14, 21);
  pdf.text(subtitle, w - 14, 21, { align: 'right' });
  pdf.setTextColor(...NAVY);
}

export async function downloadScorecardPdf(card: Scorecard, includeAnswers = true) {
  const { jsPDF, autoTable } = await loadPdf();
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  header(pdf, 'Individual Scorecard');

  pdf.setFont('times', 'bold');
  pdf.setFontSize(16);
  pdf.text(`Lesson ${card.lessonNumber}: ${card.lessonTitle}`, 14, 42);

  autoTable(pdf, {
    startY: 47,
    theme: 'grid',
    styles: { fontSize: 10, cellPadding: 2.5 },
    headStyles: { fillColor: NAVY },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 48 }, 2: { fontStyle: 'bold', cellWidth: 40 } },
    body: [
      ['Student name', card.studentName, 'Student ID', card.rollNumber],
      ['Class', card.className, 'Attempt number', String(card.attemptNumber)],
      ['Maximum marks', String(card.maxMarks), 'Obtained marks', String(card.obtained)],
      ['Correct answers', String(card.correct), 'Incorrect answers', String(card.incorrect)],
      ['Unanswered', String(card.unanswered), 'Percentage', `${card.percentage}%`],
      ['Grade', card.grade, 'Result', card.passed ? 'PASS' : 'REVISION REQUIRED'],
      ['Time taken', formatDuration(card.timeTakenSeconds), 'Examination date', formatDateTime(card.submittedAt)],
      ['Pass marks', String(card.passMarks), 'Identity', card.identityVerified ? 'Verified by teacher' : 'Practice profile (unverified)'],
    ],
  });

  autoTable(pdf, {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    startY: (pdf as any).lastAutoTable.finalY + 6,
    head: [['Category', 'Marks obtained', 'Maximum']],
    body: card.categories.map((c) => [CATEGORY_LABELS[c.category], String(c.obtained), String(c.max)]),
    headStyles: { fillColor: NAVY },
    styles: { fontSize: 10 },
  });

  if (includeAnswers) {
    autoTable(pdf, {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      startY: (pdf as any).lastAutoTable.finalY + 6,
      head: [['#', 'Question', 'Your answer', 'Correct answer', '']],
      body: card.results.map((r, i) => [
        String(i + 1),
        r.prompt,
        r.given ?? '—',
        r.correctAnswer + (r.reference ? `\n(${r.reference})` : ''),
        r.status === 'correct' ? '✓' : r.status === 'incorrect' ? '✗' : '–',
      ]),
      headStyles: { fillColor: NAVY },
      styles: { fontSize: 8.5, cellPadding: 2 },
      columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 72 }, 4: { cellWidth: 8, halign: 'center' } },
    });
  }

  const pages = pdf.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    pdf.setPage(i);
    pdf.setFontSize(8);
    pdf.setTextColor(120);
    pdf.text(`Generated ${new Date().toLocaleString('en-IN')} · Page ${i} of ${pages}`, 14, 290);
  }
  pdf.save(`Scorecard-${card.rollNumber}-L${card.lessonNumber}-A${card.attemptNumber}.pdf`);
}

export type ReportRow = { name: string; roll: string; verified: boolean; attempts: number; lessonsPassed: number; avg: number; best: number; lastActive: string };

export async function downloadClassReportPdf(rows: ReportRow[], title = 'Class Report') {
  const { jsPDF, autoTable } = await loadPdf();
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  header(pdf, title);
  autoTable(pdf, {
    startY: 38,
    head: [['Student ID', 'Student name', 'Verified', 'Attempts', 'Lessons passed', 'Average %', 'Best marks', 'Last active']],
    body: rows.map((r) => [r.roll, r.name, r.verified ? 'Yes' : 'No', r.attempts, r.lessonsPassed, `${r.avg.toFixed(1)}%`, `${r.best}/25`, r.lastActive]),
    headStyles: { fillColor: NAVY },
    styles: { fontSize: 9 },
  });
  pdf.save(`Bethel-Bible-Academy-${title.replace(/\s+/g, '-')}.pdf`);
}
