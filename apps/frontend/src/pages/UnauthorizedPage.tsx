import React from 'react';
import { Link } from 'react-router-dom';

export function UnauthorizedPage(): React.ReactElement {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="max-w-md w-full bg-white rounded-lg border border-slate-200 p-8 text-center">
        <h1 className="text-2xl font-bold text-red-700">403 — Unauthorized</h1>
        <p className="mt-2 text-sm text-slate-600">
          You do not have permission to access this section of ParikshaHub.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block rounded bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Return to Login
        </Link>
      </div>
    </div>
  );
}
