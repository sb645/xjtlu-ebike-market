import type { ReservationStatus } from "@prisma/client";

export const RESERVATION_PENDING_TTL_HOURS = 48;
export const RESERVATION_ACCEPTED_TTL_HOURS = 48;

/**
 * Compute the lazy effective status of a reservation against `now`.
 * Both read paths and write-first expiration cleanup share this threshold so
 * expired PENDING / ACCEPTED reservations are never treated as active or
 * allowed to expose counterparty contact information.
 */
export function getEffectiveReservationStatus(
  reservation: { status: ReservationStatus; expiresAt: Date | string },
  now: Date = new Date(),
): ReservationStatus {
  const expiresMs =
    reservation.expiresAt instanceof Date
      ? reservation.expiresAt.getTime()
      : Date.parse(reservation.expiresAt);

  if (
    (reservation.status === "PENDING" || reservation.status === "ACCEPTED") &&
    !Number.isNaN(expiresMs) &&
    expiresMs <= now.getTime()
  ) {
    return "EXPIRED";
  }

  return reservation.status;
}

/** Whether counterparty contact details may be unlocked for a reservation at `now`. */
export function canUnlockContact(
  reservation: { status: ReservationStatus; expiresAt: Date | string },
  now: Date = new Date(),
): boolean {
  return getEffectiveReservationStatus(reservation, now) === "ACCEPTED";
}
