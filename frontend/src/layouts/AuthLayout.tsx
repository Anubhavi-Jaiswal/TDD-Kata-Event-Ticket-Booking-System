import { Outlet } from 'react-router';
import { Brand } from '../components/Brand.tsx';

/** Focused layout for login and registration: no navigation, a single centred card. */
export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10">
      <header>
        <Brand />
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mt-10 w-full max-w-md rounded-2xl focus:outline-none border border-line bg-card p-8 shadow-lift"
      >
        <Outlet />
      </main>
    </div>
  );
}
