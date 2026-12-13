import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { EventInput, EventUpdate } from '../../api/events.ts';
import { CATEGORIES, type Event } from '../../types/api.ts';
import { CATEGORY_LABELS } from '../../utils/categories.ts';
import { cx } from '../../utils/cx.ts';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../../utils/formatDate.ts';
import { applyServerErrors } from '../../utils/formErrors.ts';
import {
  asCategory,
  eventEditSchema,
  eventFormSchema,
  type EventFormValues,
} from '../../validation/event.ts';
import { FormAlert } from '../forms/FormAlert.tsx';
import { Button } from '../ui/Button.tsx';
import { fieldClasses, TextField } from '../ui/TextField.tsx';

const FIELDS = [
  'eventCode',
  'name',
  'venue',
  'category',
  'description',
  'eventDate',
  'ticketPrice',
  'totalSeats',
] as const;

type Props =
  | {
      mode: 'create';
      event?: undefined;
      onSubmit: (input: EventInput) => Promise<void>;
      onCancel: () => void;
    }
  | {
      mode: 'edit';
      event: Event;
      onSubmit: (changes: EventUpdate) => Promise<void>;
      onCancel: () => void;
    };

function toInput(values: Partial<EventFormValues>): Partial<EventInput> {
  const input: Partial<EventInput> = {};
  if (values.eventCode !== undefined) input.eventCode = values.eventCode.trim().toUpperCase();
  if (values.name !== undefined) input.name = values.name.trim();
  if (values.venue !== undefined) input.venue = values.venue.trim();
  if (values.category !== undefined) input.category = asCategory(values.category);
  if (values.description !== undefined) input.description = values.description.trim();
  if (values.eventDate !== undefined) input.eventDate = fromDateTimeLocalValue(values.eventDate);
  if (values.ticketPrice !== undefined) input.ticketPrice = values.ticketPrice.trim();
  if (values.totalSeats !== undefined) input.totalSeats = Number(values.totalSeats);
  return input;
}

/** Create and edit form. Edit sends only the fields the admin actually changed. */
export function EventForm(props: Props) {
  const { mode, event } = props;
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<EventFormValues>({
    // In edit mode totalSeats isn't rendered, so validate without it.
    resolver: zodResolver(
      mode === 'edit' ? (eventEditSchema as typeof eventFormSchema) : eventFormSchema,
    ),
    defaultValues: event
      ? {
          eventCode: event.eventCode,
          name: event.name,
          venue: event.venue,
          category: event.category,
          description: event.description,
          eventDate: toDateTimeLocalValue(event.eventDate),
          ticketPrice: event.ticketPrice,
          totalSeats: String(event.totalSeats),
        }
      : {
          category: '',
          eventCode: '',
          name: '',
          venue: '',
          description: '',
          eventDate: '',
          ticketPrice: '',
          totalSeats: '',
        },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      if (props.mode === 'create') {
        await props.onSubmit(toInput(values) as EventInput);
      } else {
        const changed = Object.fromEntries(
          FIELDS.filter((f) => f !== 'totalSeats' && dirtyFields[f]).map((f) => [f, values[f]]),
        ) as Partial<EventFormValues>;
        if (Object.keys(changed).length === 0) {
          setFormError('No changes to save');
          return;
        }
        await props.onSubmit(toInput(changed));
      }
    } catch (error) {
      setFormError(
        applyServerErrors(error, setError, FIELDS, { 'Event code already exists': 'eventCode' }),
      );
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormAlert message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Event code"
          hint="3–20 letters, digits or hyphens; must be unique"
          autoCapitalize="characters"
          error={errors.eventCode?.message}
          {...register('eventCode')}
        />
        <div>
          <label htmlFor="event-category" className="mb-1.5 block text-sm font-medium">
            Category
          </label>
          <select
            id="event-category"
            aria-invalid={errors.category ? true : undefined}
            aria-describedby={errors.category ? 'event-category-error' : undefined}
            className={cx(fieldClasses, errors.category ? 'border-danger' : 'border-line')}
            {...register('category')}
          >
            <option value="" disabled>
              Choose a category
            </option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
          {errors.category && (
            <p id="event-category-error" className="mt-1.5 text-xs text-danger">
              {errors.category.message}
            </p>
          )}
        </div>
        <TextField
          label="Name"
          error={errors.name?.message}
          className="sm:col-span-2"
          {...register('name')}
        />
        <TextField
          label="Venue"
          error={errors.venue?.message}
          className="sm:col-span-2"
          {...register('venue')}
        />
        <TextField
          label="Date and time"
          type="datetime-local"
          hint="In your local time"
          error={errors.eventDate?.message}
          {...register('eventDate')}
        />
        <TextField
          label="Ticket price (₹)"
          inputMode="decimal"
          placeholder="0 for a free event"
          error={errors.ticketPrice?.message}
          {...register('ticketPrice')}
        />
        {mode === 'create' && (
          <TextField
            label="Total seats"
            inputMode="numeric"
            error={errors.totalSeats?.message}
            {...register('totalSeats')}
          />
        )}
      </div>
      <div>
        <label htmlFor="event-description" className="mb-1.5 block text-sm font-medium">
          Description
        </label>
        <textarea
          id="event-description"
          rows={4}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? 'event-description-error' : undefined}
          className={cx(
            fieldClasses,
            'h-auto py-2.5',
            errors.description ? 'border-danger' : 'border-line',
          )}
          {...register('description')}
        />
        {errors.description && (
          <p id="event-description-error" className="mt-1.5 text-xs text-danger">
            {errors.description.message}
          </p>
        )}
      </div>
      {mode === 'edit' && (
        <p className="text-xs text-muted">
          To change capacity, use “Add seats” from the events table.
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={props.onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {mode === 'create' ? 'Create event' : 'Save changes'}
        </Button>
      </div>
    </form>
  );
}
