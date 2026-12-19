import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../../lib/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingState } from '../../components/common/States';

interface SimulatorInfo {
  name: string;
  healthy: boolean;
  activeRules: Array<{ id: string; mode: string; activations: number }>;
}

export function AdminSimulators(): React.ReactElement {
  const qc = useQueryClient();
  const [selectedSim, setSelectedSim] = useState('payment-gateway');
  const [mode, setMode] = useState('SERVICE_UNAVAILABLE');

  const sims = useQuery({
    queryKey: ['admin-simulators'],
    queryFn: () => apiFetch<SimulatorInfo[]>('/api/v1/admin/simulators'),
  });

  const injectMut = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/admin/simulators/${selectedSim}/failures`, {
        method: 'POST',
        body: JSON.stringify({ mode }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-simulators'] }),
  });

  const resetMut = useMutation({
    mutationFn: () => apiFetch('/api/v1/admin/simulators/reset', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-simulators'] }),
  });

  if (sims.isLoading) return <LoadingState message="Loading simulators..." />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Simulator Control Centre</h1>
        <button
          type="button"
          onClick={() => resetMut.mutate()}
          className="rounded border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          Reset All Failures
        </button>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
        Demo/Development Only: Failure injection affects simulated external services.
      </div>

      <div className="bg-white rounded-lg border border-slate-200 p-5 flex flex-wrap gap-3 items-end">
        <div>
          <label className="block text-xs font-medium text-slate-600">Simulator</label>
          <select
            value={selectedSim}
            onChange={(e) => setSelectedSim(e.target.value)}
            className="mt-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="payment-gateway">payment-gateway</option>
            <option value="sms-vendor">sms-vendor</option>
            <option value="whatsapp-vendor">whatsapp-vendor</option>
            <option value="scanning-hub">scanning-hub</option>
            <option value="department-endpoint">department-endpoint</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">Failure Mode</label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="mt-1 rounded border border-slate-300 px-3 py-1.5 text-sm"
          >
            <option value="SERVICE_UNAVAILABLE">SERVICE_UNAVAILABLE (503)</option>
            <option value="HTTP_500">HTTP_500</option>
            <option value="TIMEOUT">TIMEOUT</option>
            <option value="DELAY">DELAY</option>
            <option value="DUPLICATE_CALLBACK">DUPLICATE_CALLBACK</option>
            <option value="RESPONSE_LOST">RESPONSE_LOST</option>
            <option value="RATE_LIMITED">RATE_LIMITED (429)</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => injectMut.mutate()}
          className="rounded bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Inject Failure
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(sims.data?.data ?? []).map((s) => (
          <div key={s.name} className="bg-white rounded-lg border border-slate-200 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-sm font-semibold text-slate-900">{s.name}</span>
              <StatusBadge status={s.healthy ? 'VALID' : 'FAILED'} />
            </div>
            <p className="text-xs text-slate-500">Active failure rules: {s.activeRules.length}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
