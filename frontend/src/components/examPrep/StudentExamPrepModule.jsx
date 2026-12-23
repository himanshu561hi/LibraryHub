import React, { useEffect, useState, useCallback } from 'react';
import client from '../../services/api/client';
import { API_ENDPOINTS } from '../../services/api/endpoints';
import {
  BookOpen,
  Play,
  CheckCircle2,
  XCircle,
  Bookmark,
  Flag,
  Clock,
  Award,
  RotateCcw,
  History,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  Languages,
  Send,
  LayoutGrid,
  X,
} from 'lucide-react';

const PALETTE_STYLE = {
  NOT_VISITED: 'bg-brand-surface-muted text-brand-navy-500 border-brand-surface-border',
  UNANSWERED: 'bg-white text-brand-navy-700 border-brand-navy-300',
  ANSWERED: 'bg-emerald-600 text-white border-emerald-600',
  MARKED_FOR_REVIEW: 'bg-amber-500 text-white border-amber-500',
  ANSWERED_AND_MARKED: 'bg-indigo-600 text-white border-indigo-600',
  SKIPPED: 'bg-slate-200 text-slate-700 border-slate-300',
};

export default function StudentExamPrepModule() {
  const [view, setView] = useState('overview'); // overview | practice | session | result | bookmarks | incorrect | history
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [overview, setOverview] = useState(null);
  const [exams, setExams] = useState([]);
  const [dailyQuiz, setDailyQuiz] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [bookmarks, setBookmarks] = useState([]);
  const [incorrectQs, setIncorrectQs] = useState([]);
  const [history, setHistory] = useState([]);

  // Session config
  const [cfg, setCfg] = useState({
    examCode: '',
    subject: '',
    topic: '',
    difficulty: 'mixed',
    language: 'en',
    mode: 'LEARNING',
    questionCount: 10,
    durationMinutes: '',
  });

  // Active session state
  const [session, setSession] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [displayLang, setDisplayLang] = useState('en');
  const [selectedOpt, setSelectedOpt] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [showMobilePalette, setShowMobilePalette] = useState(false);
  const [resultData, setResultData] = useState(null);
  const [remainingSec, setRemainingSec] = useState(null);

  // Report modal
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('WRONG_ANSWER');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMsg, setReportMsg] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, exRes, dqRes, recRes] = await Promise.all([
        client.get(API_ENDPOINTS.EXAM_PREP.OVERVIEW),
        client.get(API_ENDPOINTS.EXAM_PREP.EXAMS),
        client.get(API_ENDPOINTS.EXAM_PREP.DAILY_QUIZ).catch(() => null),
        client.get(API_ENDPOINTS.EXAM_PREP.RECOMMENDATIONS).catch(() => null),
      ]);
      if (ovRes?.success) setOverview(ovRes.data);
      if (exRes?.success) setExams(exRes.data || []);
      if (dqRes?.success) setDailyQuiz(dqRes.data);
      if (recRes?.success) setRecommendations(recRes.data || []);
    } catch (err) {
      setError(err.message || 'Failed to load exam preparation data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (view !== 'session' || remainingSec === null || remainingSec <= 0) return;
    const t = setInterval(() => {
      setRemainingSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [view, remainingSec]);

  const loadSubjects = async (examCode) => {
    try {
      const url = examCode
        ? `${API_ENDPOINTS.EXAM_PREP.SUBJECTS}?examCode=${encodeURIComponent(examCode)}`
        : API_ENDPOINTS.EXAM_PREP.SUBJECTS;
      const res = await client.get(url);
      if (res?.success) setSubjects(res.data || []);
    } catch {
      setSubjects([]);
    }
  };

  useEffect(() => {
    if (view === 'practice') loadSubjects(cfg.examCode);
  }, [view, cfg.examCode]);

  const startSession = async (override = {}) => {
    setLoading(true);
    setError('');
    try {
      const payload = {
        ...cfg,
        ...override,
        questionCount: Number(override.questionCount || cfg.questionCount),
        durationMinutes: cfg.durationMinutes ? Number(cfg.durationMinutes) : null,
      };
      const res = await client.post(API_ENDPOINTS.EXAM_PREP.START_SESSION, payload);
      if (!res?.success) throw new Error(res?.error?.message || 'Unable to start session.');
      setSession(res.data);
      setCurrentIdx(0);
      setDisplayLang(res.data.language || 'en');
      setSelectedOpt(null);
      setFeedback(null);
      setRemainingSec(res.data.durationSeconds || null);
      setView('session');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resumeSession = async (sessionId) => {
    setLoading(true);
    setError('');
    try {
      const res = await client.get(API_ENDPOINTS.EXAM_PREP.GET_SESSION(sessionId));
      if (!res?.success) throw new Error(res?.error?.message || 'Unable to resume session.');
      setSession(res.data);
      setCurrentIdx(res.data.currentQuestionIndex || 0);
      setDisplayLang(res.data.language || 'en');
      setSelectedOpt(res.data.palette?.[res.data.currentQuestionIndex || 0]?.selectedDisplayOption || null);
      setFeedback(null);
      setRemainingSec(res.data.remainingSeconds ?? null);
      setView('session');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = async (markForReview = false, goNext = false) => {
    if (!session) return;
    const q = session.questions[currentIdx];
    if (!q) return;
    setSaving(true);
    setError('');
    try {
      const res = await client.post(API_ENDPOINTS.EXAM_PREP.SUBMIT_ANSWER(session.sessionId), {
        questionId: q.questionId,
        selectedDisplayOption: selectedOpt,
        markForReview,
        currentQuestionIndex: goNext ? Math.min(currentIdx + 1, session.questions.length - 1) : currentIdx,
      });
      if (!res?.success) throw new Error(res?.error?.message || 'Failed to save answer.');
      const nextPalette = [...session.palette];
      nextPalette[currentIdx] = {
        ...nextPalette[currentIdx],
        state: res.data.state,
        selectedDisplayOption: res.data.selectedDisplayOption,
      };
      setSession({ ...session, palette: nextPalette });
      if (res.data.feedback) setFeedback(res.data.feedback);
      if (goNext && currentIdx < session.questions.length - 1) {
        const nextIdx = currentIdx + 1;
        setCurrentIdx(nextIdx);
        setSelectedOpt(nextPalette[nextIdx]?.selectedDisplayOption || null);
        setFeedback(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    if (!session) return;
    const q = session.questions[currentIdx];
    try {
      const res = await client.post(API_ENDPOINTS.EXAM_PREP.SKIP_QUESTION(session.sessionId), {
        questionId: q.questionId,
      });
      if (res?.success) {
        const nextPalette = [...session.palette];
        nextPalette[currentIdx] = { ...nextPalette[currentIdx], state: res.data.state };
        setSession({ ...session, palette: nextPalette });
      }
    } catch {
      // non-fatal
    }
    if (currentIdx < session.questions.length - 1) {
      const ni = currentIdx + 1;
      setCurrentIdx(ni);
      setSelectedOpt(session.palette[ni]?.selectedDisplayOption || null);
      setFeedback(null);
    }
  };

  const handleFinish = async () => {
    if (!session) return;
    setSaving(true);
    setConfirmFinish(false);
    setShowMobilePalette(false);
    try {
      const res = await client.post(API_ENDPOINTS.EXAM_PREP.FINISH_SESSION(session.sessionId));
      if (!res?.success) throw new Error(res?.error?.message || 'Submission failed.');
      if (res.data.attemptId) {
        const detail = await client.get(API_ENDPOINTS.EXAM_PREP.RESULT(res.data.attemptId));
        if (detail?.success) setResultData(detail.data);
      } else {
        setResultData({ attempt: res.data.summary, review: [] });
      }
      setView('result');
      loadOverview();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleBookmark = async (questionId) => {
    try {
      await client.post(API_ENDPOINTS.EXAM_PREP.BOOKMARKS, { questionId, examCode: session?.examCode || null });
      loadOverview();
    } catch {
      // ignore
    }
  };

  const handleReportSubmit = async () => {
    const q = session?.questions[currentIdx];
    if (!q) return;
    try {
      const res = await client.post(API_ENDPOINTS.EXAM_PREP.REPORTS, {
        questionId: q.questionId,
        reason: reportReason,
        details: reportDetails,
      });
      if (res?.success) {
        setReportMsg('Question reported for admin review.');
        setReportDetails('');
        setTimeout(() => {
          setShowReport(false);
          setReportMsg('');
        }, 1200);
      }
    } catch (err) {
      setReportMsg(err.message);
    }
  };

  const openBookmarks = async () => {
    setView('bookmarks');
    const res = await client.get(API_ENDPOINTS.EXAM_PREP.BOOKMARKS);
    if (res?.success) setBookmarks(res.data || []);
  };

  const openIncorrect = async () => {
    setView('incorrect');
    const res = await client.get(API_ENDPOINTS.EXAM_PREP.INCORRECT);
    if (res?.success) setIncorrectQs(res.data || []);
  };

  const openHistory = async () => {
    setView('history');
    const res = await client.get(API_ENDPOINTS.EXAM_PREP.HISTORY);
    if (res?.success) setHistory(res.data || []);
  };

  const currentQuestion = session?.questions?.[currentIdx];
  const selectedSubjectObj = subjects.find((s) => s.subject === cfg.subject);
  const progressPct = session ? Math.round(((currentIdx + 1) / session.totalQuestions) * 100) : 0;

  const fmtTime = (sec) => {
    if (sec === null || sec === undefined) return 'Untimed';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const renderPaletteGrid = () => (
    <div className="grid grid-cols-5 sm:grid-cols-6 lg:grid-cols-5 gap-2">
      {session.palette.map((item) => (
        <button
          key={item.questionId}
          onClick={() => {
            setCurrentIdx(item.index);
            setSelectedOpt(item.selectedDisplayOption || null);
            setFeedback(null);
            setShowMobilePalette(false);
          }}
          className={`h-10 rounded-xl border text-xs font-bold transition-transform active:scale-95 ${
            PALETTE_STYLE[item.state] || PALETTE_STYLE.NOT_VISITED
          } ${item.index === currentIdx ? 'ring-2 ring-brand-gold-500 ring-offset-1' : ''}`}
        >
          {item.index + 1}
        </button>
      ))}
    </div>
  );

  return (
    <div className={`space-y-4 sm:space-y-6 ${view === 'session' ? 'pb-24 lg:pb-8' : 'pb-8'}`}>
      {/* Responsive Sub-navigation */}
      {view !== 'session' && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: 'overview', label: 'Overview', icon: Award, onClick: () => setView('overview') },
            { id: 'practice', label: 'Start Practice', icon: Play, onClick: () => setView('practice') },
            { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark, onClick: openBookmarks },
            { id: 'incorrect', label: 'Incorrect', icon: RotateCcw, onClick: openIncorrect },
            { id: 'history', label: 'History', icon: History, onClick: openHistory },
          ].map((btn) => (
            <button
              key={btn.id}
              onClick={btn.onClick}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
                view === btn.id
                  ? 'bg-brand-navy-950 text-white border-brand-navy-950 shadow-soft-sm'
                  : 'bg-white text-brand-navy-700 border-brand-surface-border hover:bg-brand-surface-muted'
              }`}
            >
              <btn.icon className="w-3.5 h-3.5" />
              {btn.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-12 text-brand-navy-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin mr-2" />
          Loading Exam Preparation...
        </div>
      )}

      {/* OVERVIEW */}
      {!loading && view === 'overview' && overview && (
        <div className="space-y-4 sm:space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {[
              { label: 'Published', value: overview.publishedQuestions ?? 0, accent: 'text-brand-navy-950' },
              { label: 'Attempted', value: overview.totalAttempted ?? 0, accent: 'text-brand-navy-950' },
              { label: 'Accuracy', value: `${overview.overallAccuracy ?? 0}%`, accent: 'text-emerald-700' },
              { label: 'Bookmarks', value: overview.bookmarkCount ?? 0, accent: 'text-brand-gold-700' },
            ].map((card) => (
              <div key={card.label} className="bg-white rounded-2xl p-4 sm:p-5 shadow-soft border border-brand-surface-border">
                <p className="text-[10px] sm:text-xs font-bold text-brand-navy-500 uppercase tracking-wide">{card.label}</p>
                <p className={`text-xl sm:text-2xl font-bold mt-1.5 ${card.accent}`}>{card.value}</p>
              </div>
            ))}
          </div>

          {overview.incompleteSession && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-amber-900">Continue Last Incomplete Session</p>
                <p className="text-xs text-amber-800 mt-1">
                  {overview.incompleteSession.subject || overview.incompleteSession.examCode || 'Mixed Practice'} ·{' '}
                  {overview.incompleteSession.totalQuestions} questions · {overview.incompleteSession.mode} mode
                </p>
              </div>
              <button
                onClick={() => resumeSession(overview.incompleteSession.sessionId)}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
              >
                Resume Session
              </button>
            </div>
          )}

          {/* Daily Quiz Card (Asia/Kolkata) */}
          {dailyQuiz && (
            <div className="bg-gradient-to-r from-brand-navy-950 to-brand-navy-800 text-white rounded-2xl p-4 sm:p-6 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-brand-gold-400">
                  Daily Quiz · {dailyQuiz.date} ({dailyQuiz.timezone})
                </div>
                <h3 className="text-base sm:text-lg font-bold mt-1">
                  {dailyQuiz.completedToday ? 'Today’s Daily Quiz Completed!' : `${dailyQuiz.questionCount}-Question Daily Challenge`}
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  {dailyQuiz.completedToday
                    ? `Score: ${dailyQuiz.todayResult?.finalScore}/${dailyQuiz.todayResult?.maxScore} (${dailyQuiz.todayResult?.accuracy}% accuracy)`
                    : 'Build your streak with a fresh mixed set of verified questions.'}
                </p>
              </div>
              {!dailyQuiz.completedToday && dailyQuiz.available && (
                <button
                  onClick={() => startSession({ sessionType: 'DAILY_QUIZ', questionCount: dailyQuiz.questionCount, mode: 'EXAM', durationMinutes: 10 })}
                  className="shrink-0 w-full sm:w-auto px-5 py-2.5 rounded-xl bg-brand-gold-500 hover:bg-brand-gold-400 text-brand-navy-950 text-xs font-bold"
                >
                  Start Daily Quiz
                </button>
              )}
            </div>
          )}

          {/* Recommendations */}
          {recommendations.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {recommendations.map((rec, i) => (
                <div key={i} className="bg-white rounded-xl p-4 border border-brand-surface-border shadow-soft-sm">
                  <div className="text-[10px] font-bold uppercase text-brand-gold-700">{rec.type.replace('_', ' ')}</div>
                  <div className="text-sm font-bold text-brand-navy-950 mt-1">{rec.title}</div>
                  <div className="text-xs text-brand-navy-600 mt-1">{rec.reason}</div>
                </div>
              ))}
            </div>
          )}

          <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-sm sm:text-base font-bold text-brand-navy-950 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-brand-gold-600" />
                Available Examinations
              </h3>
              <button
                onClick={() => setView('practice')}
                className="text-xs font-bold text-brand-gold-700 hover:underline whitespace-nowrap"
              >
                Configure Practice →
              </button>
            </div>
            {exams.length === 0 ? (
              <p className="text-xs sm:text-sm text-brand-navy-500">
                No published examination packs are live yet. Once administrators review and publish eligible questions, they will appear here automatically.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                {exams.map((ex) => {
                  const statusLabel = ex.coverageStatus || (ex.publishedQuestionCount > 0 ? 'LIMITED_PRACTICE' : 'COMING_SOON');
                  const badgeStyle =
                    statusLabel === 'AVAILABLE'
                      ? 'bg-emerald-100 text-emerald-800'
                      : statusLabel === 'PARTIAL_COVERAGE'
                      ? 'bg-amber-100 text-amber-800'
                      : statusLabel === 'LIMITED_PRACTICE'
                      ? 'bg-sky-100 text-sky-800'
                      : 'bg-slate-200 text-slate-700';
                  return (
                    <div key={ex.code} className="p-4 rounded-xl border border-brand-surface-border bg-brand-surface-muted/50 hover:border-brand-gold-400 transition-colors">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase text-brand-gold-700">{ex.category}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${badgeStyle}`}>
                          {statusLabel.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-brand-navy-950 mt-1.5">{ex.name}</div>
                      <div className="text-xs text-brand-navy-600 mt-2">
                        {ex.publishedQuestionCount || 0} published questions
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PRACTICE CONFIG */}
      {!loading && view === 'practice' && (
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border space-y-5">
          <h3 className="text-sm sm:text-base font-bold text-brand-navy-950">Configure Practice Session</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
            <label className="text-xs font-bold text-brand-navy-700 space-y-1.5">
              <span>Examination</span>
              <select
                value={cfg.examCode}
                onChange={(e) => setCfg({ ...cfg, examCode: e.target.value, subject: '', topic: '' })}
                className="w-full px-3 py-2.5 rounded-xl border border-brand-surface-border text-sm bg-white"
              >
                <option value="">All Available</option>
                {exams.map((ex) => (
                  <option key={ex.code} value={ex.code}>{ex.name}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-brand-navy-700 space-y-1.5">
              <span>Subject</span>
              <select
                value={cfg.subject}
                onChange={(e) => setCfg({ ...cfg, subject: e.target.value, topic: '' })}
                className="w-full px-3 py-2.5 rounded-xl border border-brand-surface-border text-sm bg-white"
              >
                <option value="">All Subjects</option>
                {subjects.map((s) => (
                  <option key={s.subject} value={s.subject}>{s.subject} ({s.totalQuestions})</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-brand-navy-700 space-y-1.5">
              <span>Topic</span>
              <select
                value={cfg.topic}
                onChange={(e) => setCfg({ ...cfg, topic: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-brand-surface-border text-sm bg-white"
              >
                <option value="">All Topics</option>
                {(selectedSubjectObj?.topics || []).map((t) => (
                  <option key={t.topic} value={t.topic}>{t.topic} ({t.count})</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-brand-navy-700 space-y-1.5">
              <span>Difficulty</span>
              <select
                value={cfg.difficulty}
                onChange={(e) => setCfg({ ...cfg, difficulty: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-brand-surface-border text-sm bg-white"
              >
                <option value="mixed">Mixed</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
            <label className="text-xs font-bold text-brand-navy-700 space-y-1.5">
              <span>Language</span>
              <select
                value={cfg.language}
                onChange={(e) => setCfg({ ...cfg, language: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-brand-surface-border text-sm bg-white"
              >
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </label>
            <label className="text-xs font-bold text-brand-navy-700 space-y-1.5">
              <span>Mode</span>
              <select
                value={cfg.mode}
                onChange={(e) => setCfg({ ...cfg, mode: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-brand-surface-border text-sm bg-white"
              >
                <option value="LEARNING">Learning Mode (Instant Feedback)</option>
                <option value="EXAM">Examination Mode (Delayed Results)</option>
              </select>
            </label>
            <label className="text-xs font-bold text-brand-navy-700 space-y-1.5">
              <span>Questions</span>
              <select
                value={cfg.questionCount}
                onChange={(e) => setCfg({ ...cfg, questionCount: Number(e.target.value) })}
                className="w-full px-3 py-2.5 rounded-xl border border-brand-surface-border text-sm bg-white"
              >
                {[10, 20, 25, 50].map((n) => (
                  <option key={n} value={n}>{n} Questions</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-bold text-brand-navy-700 space-y-1.5">
              <span>Timer (minutes, optional)</span>
              <input
                type="number"
                min="1"
                max="180"
                placeholder="Untimed"
                value={cfg.durationMinutes}
                onChange={(e) => setCfg({ ...cfg, durationMinutes: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-brand-surface-border text-sm bg-white"
              />
            </label>
          </div>
          <button
            onClick={() => startSession()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-brand-navy-950 text-white text-sm font-bold hover:bg-brand-navy-800 active:scale-[0.98]"
          >
            <Play className="w-4 h-4" />
            Start Practice Session
          </button>
        </div>
      )}

      {/* ACTIVE INTERACTIVE MCQ SESSION (Mobile/Tablet-first) */}
      {!loading && view === 'session' && session && currentQuestion && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-6">
          <div className="lg:col-span-3 bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border space-y-4 sm:space-y-5">
            {/* Progress bar */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-bold text-brand-navy-950">
                    Q{currentIdx + 1} / {session.totalQuestions}
                  </span>
                  <span className="text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-brand-surface-muted text-brand-navy-600">
                    {currentQuestion.subject}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  {currentQuestion.availableLanguages?.length > 1 && (
                    <button
                      onClick={() => setDisplayLang((l) => (l === 'en' ? 'hi' : 'en'))}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-brand-surface-border text-xs font-bold"
                    >
                      <Languages className="w-3.5 h-3.5" />
                      {displayLang === 'en' ? 'हिन्दी' : 'EN'}
                    </button>
                  )}
                  <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-surface-muted text-xs font-bold text-brand-navy-800">
                    <Clock className="w-3.5 h-3.5" />
                    {fmtTime(remainingSec)}
                  </span>
                  <button
                    onClick={() => setShowMobilePalette(true)}
                    className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-brand-surface-border text-xs font-bold"
                    aria-label="Open Question Palette"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="w-full h-1.5 rounded-full bg-brand-surface-muted overflow-hidden">
                <div
                  className="h-full bg-brand-gold-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="text-sm sm:text-base font-medium text-brand-navy-950 whitespace-pre-wrap leading-relaxed pt-1">
              {currentQuestion.question?.[displayLang] || currentQuestion.question?.en || currentQuestion.question?.hi}
            </div>

            <div className="space-y-2.5">
              {(currentQuestion.options || []).map((opt) => {
                const active = selectedOpt === opt.id;
                return (
                  <button
                    key={opt.id}
                    onClick={() => setSelectedOpt(opt.id)}
                    className={`w-full min-h-[52px] text-left p-3.5 rounded-xl border transition-all active:scale-[0.99] flex items-start gap-3 ${
                      active
                        ? 'border-brand-navy-950 bg-brand-navy-950/5 ring-1 ring-brand-navy-950'
                        : 'border-brand-surface-border hover:bg-brand-surface-muted'
                    }`}
                  >
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      active ? 'bg-brand-navy-950 text-white' : 'bg-brand-surface-muted text-brand-navy-700'
                    }`}>
                      {opt.id}
                    </span>
                    <span className="text-sm text-brand-navy-900 pt-0.5 leading-snug">
                      {opt[displayLang] || opt.en || opt.hi}
                    </span>
                  </button>
                );
              })}
            </div>

            {feedback && (
              <div className={`p-4 rounded-xl border text-sm space-y-1.5 ${
                feedback.isCorrect ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'
              }`}>
                <div className="font-bold flex items-center gap-1.5 text-xs sm:text-sm">
                  {feedback.isCorrect ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0" />}
                  {feedback.isCorrect ? 'Correct!' : `Incorrect — Correct Option: ${feedback.correctDisplayOption}`}
                </div>
                {(feedback.explanation?.[displayLang] || feedback.explanation?.en) && (
                  <p className="text-xs leading-relaxed">
                    {feedback.explanation?.[displayLang] || feedback.explanation?.en}
                  </p>
                )}
              </div>
            )}

            {/* Desktop Controls */}
            <div className="hidden lg:flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-brand-surface-border">
              <div className="flex flex-wrap gap-2">
                <button
                  disabled={currentIdx === 0}
                  onClick={() => {
                    const ni = currentIdx - 1;
                    setCurrentIdx(ni);
                    setSelectedOpt(session.palette[ni]?.selectedDisplayOption || null);
                    setFeedback(null);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-brand-surface-border text-xs font-bold disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" /> Prev
                </button>
                <button disabled={saving} onClick={() => handleSubmitAnswer(false, false)} className="px-3.5 py-2 rounded-xl bg-brand-navy-950 text-white text-xs font-bold">
                  Save
                </button>
                <button disabled={saving} onClick={() => handleSubmitAnswer(true, false)} className="px-3.5 py-2 rounded-xl bg-amber-500 text-white text-xs font-bold">
                  Mark Review
                </button>
                <button onClick={() => setSelectedOpt(null)} className="px-3 py-2 rounded-xl border border-brand-surface-border text-xs font-bold">
                  Clear
                </button>
                <button onClick={handleSkip} className="px-3 py-2 rounded-xl border border-brand-surface-border text-xs font-bold">
                  Skip
                </button>
                <button disabled={saving} onClick={() => handleSubmitAnswer(false, true)} className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-brand-gold-500 text-brand-navy-950 text-xs font-bold">
                  Save & Next <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="flex gap-2">
                <button onClick={() => handleBookmark(currentQuestion.questionId)} className="p-2 rounded-xl border border-brand-surface-border hover:bg-brand-surface-muted" title="Bookmark">
                  <Bookmark className="w-4 h-4 text-brand-navy-700" />
                </button>
                <button onClick={() => setShowReport(true)} className="p-2 rounded-xl border border-brand-surface-border hover:bg-brand-surface-muted" title="Report">
                  <Flag className="w-4 h-4 text-brand-navy-700" />
                </button>
              </div>
            </div>

            {/* Mobile / Tablet Secondary Actions */}
            <div className="flex lg:hidden items-center justify-between gap-2 pt-3 border-t border-brand-surface-border">
              <div className="flex gap-1.5">
                <button disabled={saving} onClick={() => handleSubmitAnswer(true, false)} className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-white text-[11px] font-bold">
                  Review
                </button>
                <button onClick={() => setSelectedOpt(null)} className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold">Clear</button>
                <button onClick={handleSkip} className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold">Skip</button>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => handleBookmark(currentQuestion.questionId)} className="p-1.5 rounded-lg border" aria-label="Bookmark">
                  <Bookmark className="w-4 h-4 text-brand-navy-700" />
                </button>
                <button onClick={() => setShowReport(true)} className="p-1.5 rounded-lg border" aria-label="Report">
                  <Flag className="w-4 h-4 text-brand-navy-700" />
                </button>
              </div>
            </div>
          </div>

          {/* Desktop Sidebar Palette */}
          <div className="hidden lg:block bg-white rounded-2xl p-5 shadow-soft border border-brand-surface-border space-y-4 h-fit">
            <h4 className="text-xs font-bold uppercase text-brand-navy-700">Question Palette</h4>
            {renderPaletteGrid()}
            <button
              onClick={() => setConfirmFinish(true)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" /> Finish Session
            </button>
          </div>

          {/* Sticky Mobile/Tablet Bottom Action Bar */}
          <div className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white border-t border-brand-surface-border px-3 py-2.5 shadow-lg flex items-center gap-2">
            <button
              disabled={currentIdx === 0}
              onClick={() => {
                const ni = currentIdx - 1;
                setCurrentIdx(ni);
                setSelectedOpt(session.palette[ni]?.selectedDisplayOption || null);
                setFeedback(null);
              }}
              className="px-3 py-2.5 rounded-xl border border-brand-surface-border text-xs font-bold disabled:opacity-40"
              aria-label="Previous Question"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={saving}
              onClick={() => handleSubmitAnswer(false, true)}
              className="flex-1 py-2.5 rounded-xl bg-brand-navy-950 text-white text-xs font-bold inline-flex items-center justify-center gap-1"
            >
              Save & Next <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setConfirmFinish(true)}
              className="px-3.5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
            >
              Submit
            </button>
          </div>

          {/* Mobile Palette Drawer */}
          {showMobilePalette && (
            <div className="fixed inset-0 z-50 lg:hidden bg-black/40 flex items-end">
              <div className="bg-white w-full rounded-t-2xl p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-brand-navy-950">Question Palette</h4>
                  <button onClick={() => setShowMobilePalette(false)} className="p-1"><X className="w-5 h-5" /></button>
                </div>
                {renderPaletteGrid()}
                <button
                  onClick={() => {
                    setShowMobilePalette(false);
                    setConfirmFinish(true);
                  }}
                  className="w-full py-3 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                >
                  Finish & Submit Session
                </button>
              </div>
            </div>
          )}

          {/* Confirm Finish Modal */}
          {confirmFinish && (
            <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl p-6 max-w-sm w-full space-y-4 shadow-xl">
                <h4 className="text-base font-bold text-brand-navy-950">Submit Practice Session?</h4>
                <p className="text-xs text-brand-navy-600">
                  Once submitted, your responses will be graded on the server and cannot be modified.
                </p>
                <div className="flex justify-end gap-2">
                  <button onClick={() => setConfirmFinish(false)} className="px-4 py-2 rounded-xl border text-xs font-bold">Cancel</button>
                  <button onClick={handleFinish} className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold">Confirm Submit</button>
                </div>
              </div>
            </div>
          )}

          {/* Report Modal */}
          {showReport && (
            <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4 shadow-xl">
                <h4 className="text-base font-bold text-brand-navy-950">Report Question Issue</h4>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border text-sm"
                >
                  <option value="WRONG_ANSWER">Wrong Answer</option>
                  <option value="AMBIGUOUS_QUESTION">Ambiguous Question</option>
                  <option value="WRONG_EXPLANATION">Wrong Explanation</option>
                  <option value="TRANSLATION_ERROR">Translation Error</option>
                  <option value="TYPO_OR_FORMATTING">Typo / Formatting</option>
                </select>
                <textarea
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Describe the issue..."
                  rows={3}
                  className="w-full px-3 py-2.5 rounded-xl border text-sm"
                />
                {reportMsg && <p className="text-xs font-bold text-emerald-700">{reportMsg}</p>}
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowReport(false)} className="px-4 py-2 rounded-xl border text-xs font-bold">Close</button>
                  <button onClick={handleReportSubmit} className="px-4 py-2 rounded-xl bg-brand-navy-950 text-white text-xs font-bold">Submit Report</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* RESULT VIEW */}
      {!loading && view === 'result' && resultData && (
        <div className="space-y-4 sm:space-y-6">
          <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border space-y-4">
            <h3 className="text-base sm:text-lg font-bold text-brand-navy-950">Session Result Summary</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
              <div className="p-4 rounded-xl bg-brand-surface-muted"><div className="text-xs text-brand-navy-500 font-bold">Score</div><div className="text-xl font-bold text-brand-navy-950">{resultData.attempt.finalScore} / {resultData.attempt.maxScore}</div></div>
              <div className="p-4 rounded-xl bg-emerald-50"><div className="text-xs text-emerald-700 font-bold">Correct</div><div className="text-xl font-bold text-emerald-800">{resultData.attempt.correct}</div></div>
              <div className="p-4 rounded-xl bg-red-50"><div className="text-xs text-red-700 font-bold">Incorrect</div><div className="text-xl font-bold text-red-800">{resultData.attempt.incorrect}</div></div>
              <div className="p-4 rounded-xl bg-amber-50"><div className="text-xs text-amber-700 font-bold">Accuracy</div><div className="text-xl font-bold text-amber-800">{resultData.attempt.accuracy}%</div></div>
            </div>
            <div className="w-full h-2.5 rounded-full bg-brand-surface-muted overflow-hidden">
              <div className="h-full bg-emerald-600 transition-all" style={{ width: `${Math.min(100, resultData.attempt.accuracy || 0)}%` }} />
            </div>
          </div>
          {(resultData.review || []).length > 0 && (
            <div className="space-y-3">
              {resultData.review.map((it, idx) => (
                <div key={it.questionId} className="bg-white rounded-2xl p-4 sm:p-5 shadow-soft border border-brand-surface-border space-y-2">
                  <div className="text-xs font-bold text-brand-navy-500">Q{idx + 1} · {it.subject} · {it.isCorrect ? 'Correct' : it.selectedDisplayOption ? 'Incorrect' : 'Unattempted'}</div>
                  <div className="text-sm font-medium text-brand-navy-950">{it.question?.en || it.question?.hi}</div>
                  <div className="text-xs text-emerald-700 font-bold">Correct Option: {it.correctDisplayOption} {it.selectedDisplayOption ? `| Your Option: ${it.selectedDisplayOption}` : ''}</div>
                  {(it.explanation?.en || it.explanation?.hi) && (
                    <p className="text-xs text-brand-navy-700 bg-brand-surface-muted p-3 rounded-xl">{it.explanation?.en || it.explanation?.hi}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* BOOKMARKS */}
      {!loading && view === 'bookmarks' && (
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-bold text-brand-navy-950">Bookmarked Questions ({bookmarks.length})</h3>
            {bookmarks.length > 0 && (
              <button onClick={() => startSession({ sessionType: 'BOOKMARKED' })} className="w-full sm:w-auto px-4 py-2 rounded-xl bg-brand-navy-950 text-white text-xs font-bold">
                Practice Bookmarks
              </button>
            )}
          </div>
          {bookmarks.length === 0 ? (
            <p className="text-xs sm:text-sm text-brand-navy-500">No bookmarked questions yet.</p>
          ) : (
            <div className="divide-y divide-brand-surface-border">
              {bookmarks.map((b) => (
                <div key={b._id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2 text-xs sm:text-sm">
                  <div className="space-y-1">
                    <div className="font-medium text-brand-navy-950">
                      {b.question?.en || b.question?.hi || b.questionId}
                    </div>
                    <div className="text-[11px] text-brand-navy-500">
                      {b.subject} — {b.topic}{b.difficulty ? ` · ${b.difficulty}` : ''} · Saved {new Date(b.createdAt).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                  <button onClick={async () => { await client.delete(API_ENDPOINTS.EXAM_PREP.REMOVE_BOOKMARK(b.questionId)); openBookmarks(); }} className="w-fit text-xs text-red-600 font-bold shrink-0">Remove</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* INCORRECT */}
      {!loading && view === 'incorrect' && (
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-bold text-brand-navy-950">Incorrect Questions ({incorrectQs.length})</h3>
            {incorrectQs.length > 0 && (
              <button onClick={() => startSession({ sessionType: 'RETRY_INCORRECT' })} className="w-full sm:w-auto px-4 py-2 rounded-xl bg-brand-navy-950 text-white text-xs font-bold">
                Retry Incorrect
              </button>
            )}
          </div>
          {incorrectQs.length === 0 ? (
            <p className="text-xs sm:text-sm text-brand-navy-500">No incorrect attempts recorded yet.</p>
          ) : (
            <ul className="divide-y divide-brand-surface-border text-xs sm:text-sm">
              {incorrectQs.map((q) => (
                <li key={q.questionId} className="py-3">{q.question?.en || q.question?.hi}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* HISTORY */}
      {!loading && view === 'history' && (
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border space-y-4">
          <h3 className="text-sm sm:text-base font-bold text-brand-navy-950">Attempt History</h3>
          {history.length === 0 ? (
            <p className="text-xs sm:text-sm text-brand-navy-500">No completed practice attempts yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead>
                  <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase">
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Type</th>
                    <th className="py-2 pr-4">Exam</th>
                    <th className="py-2 pr-4">Score</th>
                    <th className="py-2">Accuracy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-brand-surface-border">
                  {history.map((a) => (
                    <tr key={a.attemptId}>
                      <td className="py-2.5 pr-4">{new Date(a.submittedAt).toLocaleDateString('en-IN')}</td>
                      <td className="py-2.5 pr-4 font-bold">{a.attemptType}</td>
                      <td className="py-2.5 pr-4">{a.examCode || 'Mixed'}</td>
                      <td className="py-2.5 pr-4">{a.finalScore} / {a.maxScore}</td>
                      <td className="py-2.5">{a.accuracy}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
