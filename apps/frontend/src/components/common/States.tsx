import React from 'react';

export function LoadingState({ message = 'Loading...' }: { message?: string }): React.ReactElement {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
      <p className="text-sm text-slate-600">{message}</p>
    </div>
  );
}

export function EmptyState({ message }: { message: string }): React.ReactElement {
  return (
    <div className="bg-white rounded-lg border border-slate-200 p-8 text-center">
      <p className="text-sm text-slate-500">{message}</p>
    </div>
  );
}

export function ErrorState({ message }: { message: string }): React.ReactElement {
  return (
    <div role="alert" className="bg-red-50 rounded-lg border border-red-200 p-4 text-sm text-red-700">
      {message}
    </div>
  );
}
