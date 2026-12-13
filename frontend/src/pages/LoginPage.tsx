import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';

export function LoginPage() {
  useDocumentTitle('Log in');
  return <h1 className="text-2xl font-semibold">Welcome back</h1>;
}
