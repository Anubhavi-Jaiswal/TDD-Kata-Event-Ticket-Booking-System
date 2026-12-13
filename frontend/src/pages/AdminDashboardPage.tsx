import { CalendarPlus, Pencil, Plus, Trash2, TriangleAlert, Users } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toApiError } from '../api/client.ts';
import { eventsApi } from '../api/events.ts';
import { AddSeatsForm } from '../components/admin/AddSeatsForm.tsx';
import { EventForm } from '../components/admin/EventForm.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { Badge } from '../components/ui/Badge.tsx';
import { Button } from '../components/ui/Button.tsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.tsx';
import { EmptyState } from '../components/ui/EmptyState.tsx';
import { Modal } from '../components/ui/Modal.tsx';
import { Pagination } from '../components/ui/Pagination.tsx';
import { Spinner } from '../components/ui/Spinner.tsx';
import { useToast } from '../contexts/ToastContext.tsx';
import { useAdminEvents } from '../hooks/useAdminEvents.ts';
import type { Event } from '../types/api.ts';
import { CATEGORY_LABELS } from '../utils/categories.ts';
import { formatEventDate } from '../utils/formatDate.ts';
import { formatPrice } from '../utils/formatMoney.ts';

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit'; event: Event }
  | { kind: 'delete'; event: Event }
  | { kind: 'seats'; event: Event }
  | null;

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
    >
      {children}
    </button>
  );
}

export function AdminDashboardPage() {
  const { state, setPage, reload, replace } = useAdminEvents();
  const toast = useToast();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [deleting, setDeleting] = useState(false);
  const close = () => setDialog(null);

  async function confirmDelete(event: Event) {
    setDeleting(true);
    try {
      await eventsApi.remove(event.id);
      await reload();
      toast.success('Event deleted');
    } catch (error) {
      toast.error(toApiError(error).message);
    } finally {
      setDeleting(false);
      close();
    }
  }

  const newEventButton = (
    <Button onClick={() => setDialog({ kind: 'create' })}>
      <Plus className="size-4" aria-hidden="true" />
      New event
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Admin dashboard"
        description="Create and manage upcoming events."
        actions={newEventButton}
      />

      {state.status === 'loading' && (
        <div className="grid place-items-center py-16 text-muted">
          <Spinner label="Loading events" />
        </div>
      )}

      {state.status === 'error' && (
        <EmptyState
          icon={<TriangleAlert className="size-10" aria-hidden="true" />}
          title="Couldn’t load events"
          description={state.error}
          action={<Button onClick={() => void reload()}>Try again</Button>}
        />
      )}

      {state.status === 'success' && state.page.items.length === 0 && (
        <EmptyState
          icon={<CalendarPlus className="size-10" aria-hidden="true" />}
          title="No upcoming events"
          description="Create the first one and it will appear on the Discover page."
          action={newEventButton}
        />
      )}

      {state.status === 'success' && state.page.items.length > 0 && (
        <>
          {/* relative: contains the absolutely positioned sr-only labels, which otherwise widen the page. */}
          <div className="relative overflow-x-auto rounded-2xl border border-line bg-card">
            <table className="w-full min-w-[46rem] text-left text-sm">
              <caption className="sr-only">Upcoming events</caption>
              <thead className="border-b border-line bg-subtle text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Event
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Date
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Price
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Seats
                  </th>
                  <th scope="col" className="px-4 py-3 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {state.page.items.map((event) => (
                  <tr key={event.id} className="hover:bg-subtle/50">
                    <td className="px-4 py-3">
                      <Link to={`/events/${event.id}`} className="font-medium hover:underline">
                        {event.name}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                        <span className="font-mono">{event.eventCode}</span>
                        <Badge>{CATEGORY_LABELS[event.category]}</Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted">
                      {formatEventDate(event.eventDate)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatPrice(event.ticketPrice)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={
                          event.availableSeats === 0 ? 'font-medium text-danger' : undefined
                        }
                      >
                        {`${event.availableSeats} / ${event.totalSeats}`}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <IconButton
                          label={`Edit ${event.name}`}
                          onClick={() => setDialog({ kind: 'edit', event })}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </IconButton>
                        <IconButton
                          label={`Add seats to ${event.name}`}
                          onClick={() => setDialog({ kind: 'seats', event })}
                        >
                          <Users className="size-4" aria-hidden="true" />
                        </IconButton>
                        <IconButton
                          label={`Delete ${event.name}`}
                          onClick={() => setDialog({ kind: 'delete', event })}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={state.page.meta} onPage={setPage} />
        </>
      )}

      <Modal open={dialog?.kind === 'create'} title="New event" onClose={close} size="lg">
        <EventForm
          mode="create"
          onCancel={close}
          onSubmit={async (input) => {
            await eventsApi.create(input);
            close();
            toast.success('Event created');
            await reload();
          }}
        />
      </Modal>

      {dialog?.kind === 'edit' && (
        <Modal open title="Edit event" onClose={close} size="lg">
          <EventForm
            mode="edit"
            event={dialog.event}
            onCancel={close}
            onSubmit={async (changes) => {
              replace(await eventsApi.update(dialog.event.id, changes));
              close();
              toast.success('Event updated');
            }}
          />
        </Modal>
      )}

      {dialog?.kind === 'seats' && (
        <Modal open title="Add seats" onClose={close}>
          <AddSeatsForm
            event={dialog.event}
            onCancel={close}
            onSubmit={async (seats) => {
              replace(await eventsApi.addSeats(dialog.event.id, seats));
              close();
              toast.success(
                `Added ${seats} ${seats === 1 ? 'seat' : 'seats'} to ${dialog.event.name}`,
              );
            }}
          />
        </Modal>
      )}

      <ConfirmDialog
        open={dialog?.kind === 'delete'}
        title="Delete this event?"
        message={
          dialog?.kind === 'delete'
            ? `${dialog.event.name} will be permanently deleted. This can't be undone.`
            : ''
        }
        confirmLabel="Delete event"
        cancelLabel="Keep event"
        busy={deleting}
        onConfirm={() => dialog?.kind === 'delete' && void confirmDelete(dialog.event)}
        onCancel={close}
      />
    </>
  );
}
