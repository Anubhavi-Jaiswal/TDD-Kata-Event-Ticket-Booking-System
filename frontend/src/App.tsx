import { createBrowserRouter, RouterProvider } from 'react-router';
import { ToastProvider } from './contexts/ToastContext.tsx';
import { routes } from './routes/AppRoutes.tsx';

const router = createBrowserRouter(routes);

export default function App() {
  return (
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>
  );
}
