import React, { useEffect, useState, useCallback } from 'react';
import client from '../../services/api/client';
import { API_ENDPOINTS } from '../../services/api/endpoints';
import {
  Search,
  Database,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Flag,
  BarChart3,
  RefreshCw,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';

export default function AdminExamPrepModule() {
  const [subTab, setSubTab] = useState('questions'); // questions | imports | reports | analytics
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  // Student dashboard quiz visibility setting (default: false / hidden)
  const [examPrepEnabled, setExamPrepEnabled] = useState(false);
  const [togglingVisibility, setTogglingVisibility] = useState(false);

  const [questions, setQuestions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, pages: 1 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  const [imports, setImports] = useState([]);
  const [reports, setReports] = useState([]);
  const [analytics, setAnalytics] = useState(null);

  const loadSettings = useCallback(async () => {
    try {
      const res = await client.get(API_ENDPOINTS.EXAM_PREP.ADMIN_SETTINGS);
      if (res?.success) {
        setExamPrepEnabled(Boolean(res.data?.examPrepEnabled));
      }
    } catch {
      setExamPrepEnabled(false);
    }
  }, []);

  const handleToggleVisibility = async () => {
    const nextVal = !examPrepEnabled;
    setTogglingVisibility(true);
    setMsg('');
    setError('');
    try {
      const res = await client.patch(API_ENDPOINTS.EXAM_PREP.ADMIN_SETTINGS, {
        examPrepEnabled: nextVal,
      });
      if (res?.success) {
        setExamPrepEnabled(Boolean(res.data?.examPrepEnabled));
        setMsg(
          nextVal
            ? 'Quiz / Exam Preparation section is now VISIBLE on Student Dashboards.'
            : 'Quiz / Exam Preparation section is now HIDDEN from Student Dashboards.'
        );
      } else {
        setError(res?.error?.message || 'Failed to update visibility setting.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setTogglingVisibility(false);
    }
  };

  const loadQuestions = useCallback(async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('lifecycleStatus', statusFilter);
      if (subjectFilter) params.set('subject', subjectFilter);
      const res = await client.get(`${API_ENDPOINTS.EXAM_PREP.ADMIN_QUESTIONS}?${params.toString()}`);
      if (res?.success) {
        setQuestions(res.data.items || []);
        setPagination(res.data.pagination || { page: 1, total: 0, pages: 1 });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, subjectFilter]);

  const loadImports = async () => {
    setLoading(true);
    try {
      const res = await client.get(API_ENDPOINTS.EXAM_PREP.ADMIN_IMPORTS);
      if (res?.success) setImports(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await client.get(API_ENDPOINTS.EXAM_PREP.ADMIN_REPORTS);
      if (res?.success) setReports(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await client.get(API_ENDPOINTS.EXAM_PREP.ADMIN_ANALYTICS);
      if (res?.success) setAnalytics(res.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (subTab === 'questions') loadQuestions(1);
    else if (subTab === 'imports') loadImports();
    else if (subTab === 'reports') loadReports();
    else if (subTab === 'analytics') loadAnalytics();
  }, [subTab, loadQuestions]);

  const handleLifecycle = async (questionId, action) => {
    setMsg('');
    setError('');
    try {
      const res = await client.post(API_ENDPOINTS.EXAM_PREP.ADMIN_LIFECYCLE(questionId), {
        action,
        reason: `Admin action: ${action}`,
      });
      if (res?.success) {
        setMsg(`${questionId} moved to ${res.data.lifecycleStatus}`);
        loadQuestions(pagination.page);
      } else {
        setError(res?.error?.message || 'Action failed');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-8">
      {/* Student Dashboard Quiz Visibility Control (Default: Hidden) */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-brand-gold-600 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-brand-navy-950">
              Student Dashboard Quiz Visibility
            </h3>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                examPrepEnabled
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {examPrepEnabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              {examPrepEnabled ? 'Visible to Students' : 'Hidden (Default)'}
            </span>
          </div>
          <p className="text-xs text-brand-navy-600 max-w-2xl">
            Controls whether the <strong>Exam Preparation / Quiz</strong> section appears in student dashboards and whether student quiz APIs accept requests. Off by default until questions are licensed, reviewed, and published.
          </p>
        </div>

        <button
          onClick={handleToggleVisibility}
          disabled={togglingVisibility}
          aria-pressed={examPrepEnabled}
          className={`shrink-0 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all active:scale-[0.98] disabled:opacity-60 ${
            examPrepEnabled
              ? 'bg-slate-800 hover:bg-slate-900 text-white'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
          }`}
        >
          {togglingVisibility ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : examPrepEnabled ? (
            <EyeOff className="w-4 h-4" />
          ) : (
            <Eye className="w-4 h-4" />
          )}
          {examPrepEnabled ? 'Hide from Students' : 'Enable for Students'}
        </button>
      </div>

      {/* Responsive Sub-navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {[
          { id: 'questions', label: 'Question Bank', icon: Search },
          { id: 'imports', label: 'Dataset Imports', icon: Database },
          { id: 'reports', label: 'Reports', icon: Flag },
          { id: 'analytics', label: 'Analytics', icon: BarChart3 },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id)}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
              subTab === t.id
                ? 'bg-brand-navy-950 text-white border-brand-navy-950'
                : 'bg-white text-brand-navy-700 border-brand-surface-border hover:bg-brand-surface-muted'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> <span>{msg}</span>
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> <span>{error}</span>
        </div>
      )}

      {subTab === 'questions' && (
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search question text or ID..."
              className="px-3 py-2.5 rounded-xl border border-brand-surface-border text-xs w-full sm:col-span-2 lg:col-span-1"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-brand-surface-border text-xs bg-white w-full"
            >
              <option value="">All Statuses</option>
              {['DRAFT', 'VALIDATED', 'UNDER_REVIEW', 'APPROVED', 'PUBLISHED', 'QUARANTINED', 'ARCHIVED'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              placeholder="Subject filter..."
              className="px-3 py-2.5 rounded-xl border border-brand-surface-border text-xs w-full"
            />
            <button
              onClick={() => loadQuestions(1)}
              className="px-3.5 py-2.5 rounded-xl bg-brand-navy-950 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Apply Filters
            </button>
          </div>

          {loading ? (
            <div className="py-10 text-center text-brand-navy-500 text-sm">
              <Loader2 className="w-5 h-5 animate-spin inline mr-2" />Loading questions...
            </div>
          ) : questions.length === 0 ? (
            <div className="py-10 text-center text-xs text-brand-navy-500">
              No questions matched your filters.
            </div>
          ) : (
            <>
              {/* Mobile / Tablet Card View */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:hidden">
                {questions.map((q) => (
                  <div key={q.questionId} className="p-4 rounded-xl border border-brand-surface-border bg-brand-surface-muted/40 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[10px] text-brand-navy-500 truncate">{q.questionId}</span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-brand-surface-border text-[10px] font-bold shrink-0">
                        {q.lifecycleStatus}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-brand-navy-950 line-clamp-2">
                      {q.question?.en || q.question?.hi}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-brand-navy-600">
                      <span className="px-2 py-0.5 rounded bg-white border border-brand-surface-border">{q.subject}</span>
                      <span className="px-2 py-0.5 rounded bg-white border border-brand-surface-border">{q.source?.license}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {q.lifecycleStatus !== 'APPROVED' && q.lifecycleStatus !== 'PUBLISHED' && (
                        <button onClick={() => handleLifecycle(q.questionId, 'APPROVE')} className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold">Approve</button>
                      )}
                      {q.lifecycleStatus === 'APPROVED' && (
                        <button onClick={() => handleLifecycle(q.questionId, 'PUBLISH')} className="flex-1 px-2.5 py-1.5 rounded-lg bg-brand-navy-950 text-white text-[11px] font-bold">Publish</button>
                      )}
                      {q.lifecycleStatus !== 'QUARANTINED' && (
                        <button onClick={() => handleLifecycle(q.questionId, 'QUARANTINE')} className="flex-1 px-2.5 py-1.5 rounded-lg bg-amber-500 text-white text-[11px] font-bold">Quarantine</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-brand-surface-border text-brand-navy-500 uppercase">
                      <th className="py-2.5 pr-3">ID</th>
                      <th className="py-2.5 pr-3">Question</th>
                      <th className="py-2.5 pr-3">Subject</th>
                      <th className="py-2.5 pr-3">License</th>
                      <th className="py-2.5 pr-3">Status</th>
                      <th className="py-2.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-surface-border">
                    {questions.map((q) => (
                      <tr key={q.questionId} className="hover:bg-brand-surface-muted/40">
                        <td className="py-3 pr-3 font-mono text-[11px]">{q.questionId}</td>
                        <td className="py-3 pr-3 max-w-xs truncate">{q.question?.en || q.question?.hi}</td>
                        <td className="py-3 pr-3">{q.subject}</td>
                        <td className="py-3 pr-3 text-[11px]">{q.source?.license}</td>
                        <td className="py-3 pr-3"><span className="px-2 py-0.5 rounded-full bg-brand-surface-muted font-bold">{q.lifecycleStatus}</span></td>
                        <td className="py-3 whitespace-nowrap space-x-1.5">
                          {q.lifecycleStatus !== 'APPROVED' && q.lifecycleStatus !== 'PUBLISHED' && (
                            <button onClick={() => handleLifecycle(q.questionId, 'APPROVE')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">Approve</button>
                          )}
                          {q.lifecycleStatus === 'APPROVED' && (
                            <button onClick={() => handleLifecycle(q.questionId, 'PUBLISH')} className="px-2.5 py-1 rounded-lg bg-brand-navy-950 text-white font-bold">Publish</button>
                          )}
                          {q.lifecycleStatus !== 'QUARANTINED' && (
                            <button onClick={() => handleLifecycle(q.questionId, 'QUARANTINE')} className="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-bold">Quarantine</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-brand-navy-600 pt-2">
            <span>Total matched: <strong>{pagination.total.toLocaleString()}</strong></span>
            <div className="flex items-center gap-2">
              <button disabled={pagination.page <= 1} onClick={() => loadQuestions(pagination.page - 1)} className="px-3 py-1.5 rounded-lg border disabled:opacity-40">Prev</button>
              <span>Page {pagination.page} / {pagination.pages || 1}</span>
              <button disabled={pagination.page >= pagination.pages} onClick={() => loadQuestions(pagination.page + 1)} className="px-3 py-1.5 rounded-lg border disabled:opacity-40">Next</button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'imports' && (
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border overflow-x-auto">
          <h3 className="text-sm font-bold text-brand-navy-950 mb-4">Dataset Import Jobs</h3>
          {imports.length === 0 ? (
            <p className="text-xs text-brand-navy-500">No executed import jobs recorded yet.</p>
          ) : (
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead><tr className="border-b uppercase text-brand-navy-500"><th className="py-2 pr-3">Job</th><th className="py-2 pr-3">Dataset</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Inserted</th><th className="py-2 pr-3">Updated</th><th className="py-2">Failed</th></tr></thead>
              <tbody className="divide-y">{imports.map((j) => (
                <tr key={j.jobId}><td className="py-2.5 pr-3 font-mono">{j.jobId}</td><td className="pr-3">{j.datasetName}</td><td className="pr-3">{j.status}</td><td className="pr-3">{j.insertedCount}</td><td className="pr-3">{j.updatedCount}</td><td>{j.failedCount}</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
      )}

      {subTab === 'reports' && (
        <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-soft border border-brand-surface-border">
          <h3 className="text-sm font-bold text-brand-navy-950 mb-4">Student Question Reports</h3>
          {reports.length === 0 ? (
            <p className="text-xs text-brand-navy-500">No open question reports.</p>
          ) : (
            <div className="divide-y text-xs">{reports.map((r) => (
              <div key={r._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div><span className="font-mono font-bold">{r.questionId}</span> · {r.reason} — {r.details}</div>
                <span className="w-fit px-2 py-0.5 rounded-full bg-brand-surface-muted font-bold">{r.status}</span>
              </div>
            ))}</div>
          )}
        </div>
      )}

      {subTab === 'analytics' && analytics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-5 shadow-soft border border-brand-surface-border">
            <h4 className="text-xs font-bold uppercase text-brand-navy-500 mb-3">By Lifecycle Status</h4>
            {Object.entries(analytics.byLifecycle || {}).map(([k, v]) => (
              <div key={k} className="flex justify-between text-xs py-1.5 border-b last:border-0 border-brand-surface-border/50"><span>{k}</span><span className="font-bold">{v}</span></div>
            ))}
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-soft border border-brand-surface-border">
            <h4 className="text-xs font-bold uppercase text-brand-navy-500 mb-3">By License</h4>
            {Object.entries(analytics.byLicense || {}).map(([k, v]) => (
              <div key={k} className="flex justify-between text-xs py-1.5 border-b last:border-0 border-brand-surface-border/50"><span className="truncate pr-2">{k}</span><span className="font-bold shrink-0">{v}</span></div>
            ))}
          </div>
          <div className="bg-white rounded-2xl p-5 shadow-soft border border-brand-surface-border sm:col-span-2 lg:col-span-1">
            <h4 className="text-xs font-bold uppercase text-brand-navy-500 mb-3">Operations</h4>
            <div className="flex justify-between text-xs py-1.5 border-b border-brand-surface-border/50"><span>Open Reports</span><span className="font-bold">{analytics.openReports}</span></div>
            <div className="flex justify-between text-xs py-1.5"><span>Tenant Attempts</span><span className="font-bold">{analytics.tenantAttemptsCount}</span></div>
          </div>
        </div>
      )}
    </div>
  );
}
