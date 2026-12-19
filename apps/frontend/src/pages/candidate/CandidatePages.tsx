import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { portalApi } from '../../services/portal-api';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingState, EmptyState, ErrorState } from '../../components/common/States';

export function CandidateDashboard(): React.ReactElement {
  const apps = useQuery({ queryKey: ['my-applications'], queryFn: portalApi.getMyApplications });
  const payments = useQuery({ queryKey: ['my-payments'], queryFn: portalApi.getMyPayments });
  const allocs = useQuery({ queryKey: ['my-allocations'], queryFn: portalApi.getMyAllocations });
  const cards = useQuery({ queryKey: ['my-admit-cards'], queryFn: portalApi.getMyAdmitCards });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Candidate Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Applications" value={apps.data?.data?.length ?? 0} />
        <StatCard label="Payments" value={payments.data?.data?.length ?? 0} />
        <StatCard label="Allocations" value={allocs.data?.data?.length ?? 0} />
        <StatCard label="Admit Cards" value={cards.data?.data?.length ?? 0} />
      </div>
    </div>
  );
}

export function CandidateRecruitments(): React.ReactElement {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ['recruitments'],
    queryFn: portalApi.getRecruitments,
  });

  const applyMutation = useMutation({
    mutationFn: (examId: string) => portalApi.createApplication(examId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-applications'] }),
  });

  if (isLoading) return <LoadingState message="Loading recruitments..." />;
  if (error || !data?.success) return <ErrorState message="Failed to load recruitments." />;
  const items = data.data ?? [];
  if (items.length === 0) return <EmptyState message="No active recruitments available." />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Available Recruitments</h1>
      {items.map((rec) => (
        <div key={rec.id} className="bg-white rounded-lg border border-slate-200 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{rec.title}</h2>
              <p className="text-xs text-slate-500">Code: {rec.code}</p>
            </div>
            <StatusBadge status={rec.status} />
          </div>
          <div className="space-y-2">
            {rec.exams.map((exam) => (
              <div key={exam.id} className="flex items-center justify-between border-t pt-2">
                <div>
                  <p className="text-sm font-medium text-slate-800">{exam.title}</p>
                  <p className="text-xs text-slate-500">
                    Exam Date: {new Date(exam.examDate).toLocaleDateString()}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={applyMutation.isPending}
                  onClick={() => applyMutation.mutate(exam.id)}
                  className="rounded bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  Apply Now
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function CandidateApplications(): React.ReactElement {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['my-applications'],
    queryFn: portalApi.getMyApplications,
  });

  const submitMutation = useMutation({
    mutationFn: (id: string) => portalApi.submitApplication(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-applications'] }),
  });

  if (isLoading) return <LoadingState message="Loading applications..." />;
  const items = data?.data ?? [];
  if (items.length === 0) return <EmptyState message="You have not created any applications yet." />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">My Applications</h1>
      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Application #</th>
              <th className="px-4 py-3">Examination</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((app) => (
              <tr key={app.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{app.applicationNumber}</td>
                <td className="px-4 py-3 text-slate-700">{app.exam.title}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={app.status} />
                </td>
                <td className="px-4 py-3">
                  {app.status === 'DRAFT' && (
                    <button
                      type="button"
                      disabled={submitMutation.isPending}
                      onClick={() => submitMutation.mutate(app.id)}
                      className="rounded bg-blue-700 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      Submit
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CandidatePayments(): React.ReactElement {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['my-payments'],
    queryFn: portalApi.getMyPayments,
  });

  const completeSim = useMutation({
    mutationFn: (id: string) => portalApi.simulateCompletePayment(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-payments'] }),
  });

  if (isLoading) return <LoadingState message="Loading payments..." />;
  const items = data?.data ?? [];
  if (items.length === 0) return <EmptyState message="No payment records found." />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Payments (Demo Simulator)</h1>
      </div>
      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Order ID</th>
              <th className="px-4 py-3">Amount (INR)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Simulator</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-xs">{p.gatewayOrderId || p.id}</td>
                <td className="px-4 py-3">{p.amount}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={p.status} />
                </td>
                <td className="px-4 py-3">
                  {p.status === 'PENDING' && (
                    <button
                      type="button"
                      onClick={() => completeSim.mutate(p.id)}
                      className="rounded bg-emerald-700 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                    >
                      Simulate Success
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CandidateAllocation(): React.ReactElement {
  const { data, isLoading } = useQuery({
    queryKey: ['my-allocations'],
    queryFn: portalApi.getMyAllocations,
  });

  if (isLoading) return <LoadingState message="Loading centre allocation..." />;
  const items = data?.data ?? [];
  if (items.length === 0) return <EmptyState message="No centre allocation assigned yet." />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Centre Allocation</h1>
      {items.map((a) => (
        <div key={a.id} className="bg-white rounded-lg border border-slate-200 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">{a.exam.title}</h2>
            <StatusBadge status={a.status} />
          </div>
          <p className="text-sm text-slate-700">
            Centre: {a.centre.name} ({a.centre.code}) — {a.centre.address}
          </p>
          <p className="text-sm text-slate-600">
            Shift: {a.shift.shiftCode} | Room: {a.room.roomNumber} | Seat: {a.seat.seatNumber}
          </p>
        </div>
      ))}
    </div>
  );
}

export function CandidateAdmitCard(): React.ReactElement {
  const { data, isLoading } = useQuery({
    queryKey: ['my-admit-cards'],
    queryFn: portalApi.getMyAdmitCards,
  });

  if (isLoading) return <LoadingState message="Loading admit cards..." />;
  const items = data?.data ?? [];
  if (items.length === 0) return <EmptyState message="No admit card generated yet." />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Admit Cards</h1>
      {items.map((c) => (
        <div key={c.id} className="bg-white rounded-lg border border-slate-200 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">{c.application.exam.title}</h2>
            <StatusBadge status={c.status} />
          </div>
          <p className="text-sm text-slate-700">Admit Card #: {c.admitCardNumber} (v{c.version})</p>
          <p className="text-xs font-mono text-slate-500">QR Credential: {c.qrHash}</p>
        </div>
      ))}
    </div>
  );
}

export function CandidateResults(): React.ReactElement {
  const { data, isLoading } = useQuery({
    queryKey: ['my-results'],
    queryFn: portalApi.getMyResults,
  });

  if (isLoading) return <LoadingState message="Loading results..." />;
  const items = data?.data ?? [];
  if (items.length === 0) return <EmptyState message="No published results available." />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Published Results</h1>
      {items.map((r) => (
        <div key={r.id} className="bg-white rounded-lg border border-slate-200 p-5 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">{r.exam.title}</h2>
            <StatusBadge status={r.status} />
          </div>
          <p className="text-lg font-bold text-blue-800">Score: {r.normalizedScore ?? r.evaluation.rawScore}</p>
          <p className="text-xs text-slate-600">
            Correct: {r.evaluation.correctCount} | Wrong: {r.evaluation.wrongCount} | Blank:{' '}
            {r.evaluation.blankCount}
          </p>
        </div>
      ))}
    </div>
  );
}
