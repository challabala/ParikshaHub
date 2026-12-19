import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { portalApi } from '../../services/portal-api';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingState, EmptyState } from '../../components/common/States';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';

export function AdminDashboard(): React.ReactElement {
  const exams = useQuery({ queryKey: ['exams'], queryFn: portalApi.getExams });
  const queues = useQuery({ queryKey: ['admin-queues'], queryFn: portalApi.getQueueDiagnostics });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Examinations" value={exams.data?.data?.length ?? 0} />
        <StatCard label="Outbox Pending" value={queues.data?.data?.outbox.pending ?? 0} />
        <StatCard label="Outbox Failed" value={queues.data?.data?.outbox.failed ?? 0} />
        <StatCard label="Dead-Letter Events" value={queues.data?.data?.deadLetterCount ?? 0} />
      </div>
    </div>
  );
}

export function AdminOperations(): React.ReactElement {
  const exams = useQuery({ queryKey: ['exams'], queryFn: portalApi.getExams });
  const [confirmExamId, setConfirmExamId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const allocateMut = useMutation({
    mutationFn: (examId: string) => portalApi.allocateExam(examId),
    onSuccess: (res) => setActionMsg(res.success ? 'Allocation completed.' : res.error?.message || 'Failed'),
  });

  const admitMut = useMutation({
    mutationFn: (examId: string) => portalApi.generateAdmitCards(examId),
    onSuccess: (res) => setActionMsg(res.success ? 'Admit cards generated.' : res.error?.message || 'Failed'),
  });

  const publishMut = useMutation({
    mutationFn: (examId: string) => portalApi.publishResults(examId),
    onSuccess: (res) => setActionMsg(res.success ? 'Results published.' : res.error?.message || 'Failed'),
  });

  if (exams.isLoading) return <LoadingState message="Loading examinations..." />;
  const items = exams.data?.data ?? [];
  if (items.length === 0) return <EmptyState message="No examinations configured." />;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Examination Operations</h1>
      {actionMsg && (
        <div className="p-3 rounded bg-blue-50 border border-blue-200 text-sm text-blue-800">{actionMsg}</div>
      )}
      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((ex) => (
              <tr key={ex.id}>
                <td className="px-4 py-3 font-mono text-xs">{ex.code}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{ex.title}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={ex.status} />
                </td>
                <td className="px-4 py-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmExamId(ex.id)}
                    className="rounded bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    Allocate
                  </button>
                  <button
                    type="button"
                    onClick={() => admitMut.mutate(ex.id)}
                    className="rounded bg-slate-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Generate Admit Cards
                  </button>
                  <button
                    type="button"
                    onClick={() => publishMut.mutate(ex.id)}
                    className="rounded bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    Publish Results
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(confirmExamId)}
        title="Confirm Centre Allocation"
        description="Run deterministic centre and seat allocation for all eligible candidates in this examination?"
        confirmLabel="Run Allocation"
        onCancel={() => setConfirmExamId(null)}
        onConfirm={() => {
          if (confirmExamId) allocateMut.mutate(confirmExamId);
          setConfirmExamId(null);
        }}
      />
    </div>
  );
}

export function AdminVerification(): React.ReactElement {
  const [qrHash, setQrHash] = useState('');
  const verifyMut = useMutation({ mutationFn: (hash: string) => portalApi.verifyQr(hash) });

  return (
    <div className="space-y-4 max-w-xl">
      <h1 className="text-2xl font-bold text-slate-900">QR Credential Verification</h1>
      <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-4">
        <input
          type="text"
          placeholder="Enter QR credential hash"
          value={qrHash}
          onChange={(e) => setQrHash(e.target.value)}
          className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={() => verifyMut.mutate(qrHash.trim())}
          className="rounded bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Verify Credential
        </button>
        {verifyMut.data?.data && (
          <div className="pt-2 border-t flex items-center gap-3">
            <span className="text-sm font-medium text-slate-700">Outcome:</span>
            <StatusBadge status={verifyMut.data.data.outcome} />
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminEvents(): React.ReactElement {
  const qc = useQueryClient();
  const queues = useQuery({ queryKey: ['admin-queues'], queryFn: portalApi.getQueueDiagnostics });
  const dlq = useQuery({ queryKey: ['admin-dlq'], queryFn: portalApi.getDeadLetterEvents });

  const replayMut = useMutation({
    mutationFn: (id: string) => portalApi.replayDeadLetter(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-dlq'] }),
  });

  if (queues.isLoading) return <LoadingState message="Loading queue diagnostics..." />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Event & Worker Monitoring</h1>
      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Queue</th>
              <th className="px-4 py-3">Waiting</th>
              <th className="px-4 py-3">Active</th>
              <th className="px-4 py-3">Completed</th>
              <th className="px-4 py-3">Failed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {(queues.data?.data?.queues ?? []).map((q) => (
              <tr key={q.name}>
                <td className="px-4 py-3 font-mono text-xs">{q.name}</td>
                <td className="px-4 py-3">{q.waiting}</td>
                <td className="px-4 py-3">{q.active}</td>
                <td className="px-4 py-3">{q.completed}</td>
                <td className="px-4 py-3">{q.failed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="text-lg font-semibold text-slate-900">Dead-Letter Events</h2>
      {(dlq.data?.data ?? []).length === 0 ? (
        <EmptyState message="No dead-letter events recorded." />
      ) : (
        <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Event Type</th>
                <th className="px-4 py-3">Queue</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {(dlq.data?.data ?? []).map((ev) => (
                <tr key={ev.id}>
                  <td className="px-4 py-3 font-mono text-xs">{ev.eventType}</td>
                  <td className="px-4 py-3">{ev.sourceQueue}</td>
                  <td className="px-4 py-3 text-red-700">{ev.failureReason}</td>
                  <td className="px-4 py-3">
                    {!ev.replayedAt && (
                      <button
                        type="button"
                        onClick={() => replayMut.mutate(ev.id)}
                        className="rounded bg-blue-700 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-800"
                      >
                        Replay
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
