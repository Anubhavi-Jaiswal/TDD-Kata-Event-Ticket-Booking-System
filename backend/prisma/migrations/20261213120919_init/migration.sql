-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EventCategory" AS ENUM ('MUSIC', 'SPORTS', 'CONFERENCE', 'THEATRE', 'COMEDY', 'WORKSHOP', 'FESTIVAL', 'OTHER');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "eventCode" VARCHAR(20) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "venue" VARCHAR(150) NOT NULL,
    "category" "EventCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "eventDate" TIMESTAMPTZ(3) NOT NULL,
    "ticketPrice" DECIMAL(10,2) NOT NULL,
    "totalSeats" INTEGER NOT NULL,
    "availableSeats" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "tickets" INTEGER NOT NULL,
    "ticketPriceAtBooking" DECIMAL(10,2) NOT NULL,
    "totalPrice" DECIMAL(12,2) NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
    "bookedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "events_eventCode_key" ON "events"("eventCode");

-- CreateIndex
CREATE INDEX "events_eventDate_idx" ON "events"("eventDate");

-- CreateIndex
CREATE INDEX "events_category_eventDate_idx" ON "events"("category", "eventDate");

-- CreateIndex
CREATE INDEX "events_ticketPrice_idx" ON "events"("ticketPrice");

-- CreateIndex
CREATE INDEX "bookings_userId_bookedAt_idx" ON "bookings"("userId", "bookedAt" DESC);

-- CreateIndex
CREATE INDEX "bookings_eventId_status_idx" ON "bookings"("eventId", "status");

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written CHECK constraints (Prisma's schema language cannot express them).
-- They are the last line of defence for the core invariants: even a buggy code
-- path cannot oversell seats, store a negative price, or record a wrong total.
-- ---------------------------------------------------------------------------

-- AddCheckConstraint
ALTER TABLE "events" ADD CONSTRAINT "events_total_seats_positive"
    CHECK ("totalSeats" > 0);

-- AddCheckConstraint
ALTER TABLE "events" ADD CONSTRAINT "events_available_seats_range"
    CHECK ("availableSeats" >= 0 AND "availableSeats" <= "totalSeats");

-- AddCheckConstraint
ALTER TABLE "events" ADD CONSTRAINT "events_ticket_price_nonnegative"
    CHECK ("ticketPrice" >= 0);

-- AddCheckConstraint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_tickets_positive"
    CHECK ("tickets" > 0);

-- AddCheckConstraint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_total_price_matches"
    CHECK ("totalPrice" = "tickets" * "ticketPriceAtBooking");
