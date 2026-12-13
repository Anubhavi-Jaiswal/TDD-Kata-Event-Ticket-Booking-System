import { createBrowserRouter } from 'react-router';
// The DOM RouterProvider wires in ReactDOM.flushSync, which navigate({ flushSync }) needs.
import { RouterProvider } from 'react-router/dom';
import { AuthProvider } from './contexts/AuthContext.tsx';
import { ToastProvider } from './contexts/ToastContext.tsx';
import { routes } from './routes/AppRoutes.tsx';

const router = createBrowserRouter(routes);

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ToastProvider>
  );
}
