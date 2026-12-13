import { Ticket } from 'lucide-react';
import { Link } from 'react-router';

export function Brand() {
  return (
    <Link to="/" className="inline-flex items-center gap-2 rounded-lg">
      <span className="grid size-8 place-items-center rounded-lg bg-accent text-white">
        <Ticket className="size-4.5" aria-hidden="true" />
      </span>
      <span className="font-display text-xl font-semibold tracking-tight">Encore</span>
    </Link>
  );
}
