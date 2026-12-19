# ParikshaHub Frontend Architecture

- **Stack**: React 18, Vite, TypeScript, Tailwind CSS, React Router, TanStack Query, Lucide React.
- **Auth**: `AuthContext` (`apps/frontend/src/context/AuthContext.tsx`) with in-memory access tokens and `HttpOnly` refresh cookies via `apiFetch`.
- **API Layer**: `apps/frontend/src/services/portal-api.ts` centralizes all typed backend calls.
- **Role Portals**: `PortalLayout` provides responsive sidebar navigation for `CANDIDATE` (`/candidate/*`) and `ADMIN` (`/admin/*`), alongside `EVALUATOR` (`/evaluator/*`) and `DEPARTMENT` (`/department/*`).
