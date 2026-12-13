import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';

export function RegisterPage() {
  useDocumentTitle('Sign up');
  return <h1 className="text-2xl font-semibold">Create your account</h1>;
}
