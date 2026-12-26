import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Plus, X } from 'lucide-react';
import { DEPARTMENTS } from '../data/seedData';
import { useOffice } from '../context/OfficeContext';
import { Avatar } from './Avatar';

export const PerformanceView: React.FC = () => {
  const { state, activeUser, can, canReviewEmployee, submitReview, updateGoalProgress } = useOffice();
  const [reviewModalOpen, setReviewModalOpen] = useState(false);

  const activeEmployees = useMemo(
    () => state.employees.filter((e) => e.status !== 'Offboarded'),
    [state.employees]
  );

  const reviewableEmployees = useMemo(
    () => activeEmployees.filter((e) => canReviewEmployee(e) && e.id !== activeUser.id),
    [activeEmployees, canReviewEmployee, activeUser.id]
  );

  const [form, setForm] = useState({
    employeeId: reviewableEmployees[0]?.id ?? activeEmployees[0]?.id ?? '',
    quarter: 'Q4 2026',
    productivity: 4,
    collaboration: 4,
    quality: 5,
    leadership: 4,
    summary: '',
    strengths: '',
    focusArea: '',
  });

  const avgScore = useMemo(() => {
    if (activeEmployees.length === 0) return 0;
    return activeEmployees.reduce((s, e) => s + e.performanceScore, 0) / activeEmployees.length;
  }, [activeEmployees]);

  const deptComparison = useMemo(() => {
    return DEPARTMENTS.map((dept) => {
      const members = activeEmployees.filter((e) => e.department === dept);
      const score =
        members.length > 0
          ? Number((members.reduce((s, e) => s + e.performanceScore, 0) / members.length).toFixed(2))
          : 0;
      const goalAvg =
        members.length > 0
          ? Math.round(
              members.reduce((s, e) => {
                if (e.goals.length === 0) return s + 75;
                return s + e.goals.reduce((gs, g) => gs + g.progress, 0) / e.goals.length;
              }, 0) / members.length
            )
          : 0;
      return {
        dept: dept === 'People & Finance' ? 'People' : dept,
        score,
        goalAvg,
      };
    });
  }, [activeEmployees]);

  const ratingDistribution = useMemo(() => {
    const buckets = [
      { band: '3.0–3.9', count: 0 },
      { band: '4.0–4.3', count: 0 },
      { band: '4.4–4.6', count: 0 },
      { band: '4.7–5.0', count: 0 },
    ];
    activeEmployees.forEach((e) => {
      if (e.performanceScore < 4.0) buckets[0].count += 1;
      else if (e.performanceScore < 4.4) buckets[1].count += 1;
      else if (e.performanceScore < 4.7) buckets[2].count += 1;
      else buckets[3].count += 1;
    });
    return buckets;
  }, [activeEmployees]);

  const allGoals = useMemo(() => {
    const targetEmps = can('performance.viewAll')
      ? activeEmployees
      : activeEmployees.filter((e) => e.id === activeUser.id);
    return targetEmps.flatMap((emp) =>
      emp.goals.map((goal) => ({ emp, goal }))
    );
  }, [activeEmployees, can, activeUser.id]);

  const visibleReviews = useMemo(() => {
    if (can('performance.viewAll')) return state.reviews;
    return state.reviews.filter((r) => r.employeeId === activeUser.id);
  }, [state.reviews, can, activeUser.id]);

  const goalCompletionPct = useMemo(() => {
    if (allGoals.length === 0) return 0;
    return Math.round(allGoals.reduce((s, x) => s + x.goal.progress, 0) / allGoals.length);
  }, [allGoals]);

  const handleSubmitReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId || !form.summary.trim()) return;
    submitReview({
      employeeId: form.employeeId,
      quarter: form.quarter,
      productivity: form.productivity,
      collaboration: form.collaboration,
      quality: form.quality,
      leadership: form.leadership,
      summary: form.summary.trim(),
      strengths: form.strengths.trim() || 'Consistent execution across deliverables.',
      focusArea: form.focusArea.trim() || 'Continue expanding cross-team mentorship.',
    });
    setReviewModalOpen(false);
    setForm((prev) => ({ ...prev, summary: '', strengths: '', focusArea: '' }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Performance Analytics
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Quarterly evaluations, rating distribution, and OKR goal progress
          </p>
        </div>
        {can('performance.review') && reviewableEmployees.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setForm((f) => ({ ...f, employeeId: reviewableEmployees[0]?.id ?? '' }));
              setReviewModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg min-h-[40px] whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Submit Review</span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
        <div className="p-5">
          <div className="text-xs text-slate-500">Office average score</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {avgScore.toFixed(2)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Out of 5.0</div>
        </div>
        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <div className="text-xs text-slate-500">Avg goal completion</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {goalCompletionPct}%
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">{allGoals.length} active OKRs</div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">Top performers</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {activeEmployees.filter((e) => e.performanceScore >= 4.6).length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Scored 4.6 or higher</div>
        </div>
        <div className="p-5 border-l border-slate-200 lg:border-l-0">
          <div className="text-xs text-slate-500">Reviews completed</div>
          <div className="font-mono tabular-nums text-2xl font-semibold text-slate-900 mt-1">
            {visibleReviews.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">Q4 2026 cycle</div>
        </div>
      </section>

      {/* Analytics Charts */}
      {can('performance.viewAll') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900">Department score benchmark</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">Mean employee review rating by department</p>
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptComparison} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="dept" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="score" name="Avg Score" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={38} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900">Rating distribution</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">Employee headcount per score band</p>
            <div className="h-[230px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ratingDistribution} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="band" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#fff', borderColor: '#E2E8F0', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="count" name="Employees" fill="#0F172A" radius={[4, 4, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* Reviews & Goals Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden min-w-0">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">Recent evaluations</h2>
            <p className="text-xs text-slate-500 mt-0.5">Submitted quarterly manager feedback</p>
          </div>
          <div className="divide-y divide-slate-100">
            {visibleReviews.map((rev) => {
              const emp = state.employees.find((e) => e.id === rev.employeeId);
              const reviewer = state.employees.find((e) => e.id === rev.reviewerId);
              return (
                <div key={rev.id} className="p-5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={emp ? `${emp.firstName} ${emp.lastName}` : 'Employee'}
                        src={emp?.avatarUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {emp ? `${emp.firstName} ${emp.lastName}` : 'Employee'}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {rev.quarter} · Reviewed by {reviewer ? `${reviewer.firstName} ${reviewer.lastName}` : 'Manager'} · {rev.date}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono tabular-nums text-base font-bold text-slate-900 shrink-0">
                      {rev.overall.toFixed(1)}
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{rev.summary}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
                    <div>
                      <span className="text-slate-500">Productivity </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">{rev.productivity}/5</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Quality </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">{rev.quality}/5</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Collab </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">{rev.collaboration}/5</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Leadership </span>
                      <span className="font-mono tabular-nums font-medium text-slate-900">{rev.leadership}/5</span>
                    </div>
                  </div>
                </div>
              );
            })}
            {visibleReviews.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                No evaluations submitted yet.
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 min-w-0">
          <h2 className="font-display text-base font-semibold text-slate-900">Quarterly OKR tracker</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Slide to update live completion progress</p>
          <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto pr-1">
            {allGoals.slice(0, 10).map(({ emp, goal }) => (
              <div key={goal.id} className="py-3.5 first:pt-1 last:pb-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 leading-snug">{goal.title}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {emp.firstName} {emp.lastName} · Due {goal.dueDate} ·{' '}
                      <span
                        className={
                          goal.status === 'Completed'
                            ? 'text-emerald-700 font-medium'
                            : goal.status === 'At Risk'
                            ? 'text-amber-700 font-medium'
                            : 'text-slate-600'
                        }
                      >
                        {goal.status}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 shrink-0">
                    {goal.progress}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={goal.progress}
                  onChange={(e) => updateGoalProgress(emp.id, goal.id, Number(e.target.value))}
                  aria-label={`Goal progress for ${goal.title}`}
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Submit Review Modal */}
      {reviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setReviewModalOpen(false)} />
          <form
            onSubmit={handleSubmitReview}
            className="relative bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">Submit performance review</h3>
              <button type="button" onClick={() => setReviewModalOpen(false)} aria-label="Close">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-600">Employee</span>
                  <select
                    value={form.employeeId}
                    onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    {reviewableEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName} ({emp.department})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-600">Review quarter</span>
                  <input
                    value={form.quarter}
                    onChange={(e) => setForm({ ...form, quarter: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-lg p-4">
                {(
                  [
                    ['productivity', 'Productivity'],
                    ['quality', 'Work quality'],
                    ['collaboration', 'Collaboration'],
                    ['leadership', 'Leadership'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{label}</span>
                      <span className="font-mono tabular-nums font-semibold text-blue-700">{form[key]}/5</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={1}
                      value={form[key]}
                      onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
                      className="w-full accent-blue-700"
                    />
                  </label>
                ))}
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">Evaluation summary *</span>
                <textarea
                  required
                  rows={3}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder="Key outcomes delivered this quarter..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">Key strengths</span>
                <input
                  value={form.strengths}
                  onChange={(e) => setForm({ ...form, strengths: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">Growth focus area</span>
                <input
                  value={form.focusArea}
                  onChange={(e) => setForm({ ...form, focusArea: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setReviewModalOpen(false)}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-medium bg-blue-700 text-white rounded-lg hover:bg-blue-800"
              >
                Publish Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
