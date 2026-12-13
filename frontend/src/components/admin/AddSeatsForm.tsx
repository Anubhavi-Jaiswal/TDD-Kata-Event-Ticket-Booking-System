import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toApiError } from '../../api/client.ts';
import type { Event } from '../../types/api.ts';
import { addSeatsSchema } from '../../validation/event.ts';
import { FormAlert } from '../forms/FormAlert.tsx';
import { Button } from '../ui/Button.tsx';
import { TextField } from '../ui/TextField.tsx';

export function AddSeatsForm({
  event,
  onSubmit,
  onCancel,
}: {
  event: Event;
  onSubmit: (seats: number) => Promise<void>;
  onCancel: () => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ seats: string }>({
    resolver: zodResolver(addSeatsSchema(event.totalSeats)),
    defaultValues: { seats: '' },
  });

  const submit = handleSubmit(async ({ seats }) => {
    setFormError(null);
    try {
      await onSubmit(Number(seats));
    } catch (error) {
      setFormError(toApiError(error).message);
    }
  });

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-muted">
        {event.name}: currently {event.availableSeats} of {event.totalSeats} seats available.
      </p>
      <FormAlert message={formError} />
      <TextField
        label="Seats to add"
        inputMode="numeric"
        autoFocus
        error={errors.seats?.message}
        {...register('seats')}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Add seats
        </Button>
      </div>
    </form>
  );
}
