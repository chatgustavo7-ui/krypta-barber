import "server-only";

import { withTenant } from "@krypta-barber/db";
import { localInstant, weekdayOf } from "@/lib/dates";

export type Slot = {
  professionalId: string;
  professionalName: string;
  startsAt: Date;
  endsAt: Date;
};

const overlaps = (aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) =>
  aStart < bEnd && bStart < aEnd;

export type BookingTransaction = Parameters<Parameters<typeof withTenant>[1]>[0];

/** Every appointment writer holds this lock until its transaction commits. */
export async function lockProfessional(tx: BookingTransaction, tenantId: string, professionalId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`agenda:${tenantId}:${professionalId}`}, 0))`;
}

export async function assertSlotFree(tx: BookingTransaction, params: {
  professionalId: string;
  startsAt: Date;
  endsAt: Date;
  excludeAppointmentId?: string;
}) {
  const { professionalId, startsAt, endsAt, excludeAppointmentId } = params;
  if (!Number.isFinite(startsAt.getTime()) || !Number.isFinite(endsAt.getTime()) || startsAt >= endsAt) {
    throw new Error("Horário inválido.");
  }
  const professional = await tx.professional.findFirst({ where: { id: professionalId, active: true } });
  if (!professional) throw new Error("Profissional indisponível.");
  const clash = await tx.appointment.findFirst({
    where: {
      professionalId,
      status: { notIn: ["CANCELLED", "NO_SHOW"] },
      startsAt: { lt: endsAt }, endsAt: { gt: startsAt },
      ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
    }, select: { id: true },
  });
  if (clash) throw new Error("Esse horário acabou de ser ocupado. Escolha outro.");
}

/** Public callers cannot bypass hours, breaks or time off by forging a slot. */
export async function assertPublicSchedule(tx: BookingTransaction, params: {
  professionalId: string; day: string; minute: number; durationMinutes: number; timezone: string;
}) {
  const hours = await tx.businessHours.findMany({ where: { weekday: weekdayOf(params.day, params.timezone) } });
  const schedule = hours.find((h) => h.professionalId === params.professionalId) ?? hours.find((h) => h.professionalId === null);
  const end = params.minute + params.durationMinutes;
  if (!schedule || schedule.closed || params.minute < schedule.opensAt || end > schedule.closesAt ||
      (schedule.breakStart !== null && schedule.breakEnd !== null && params.minute < schedule.breakEnd && end > schedule.breakStart)) {
    throw new Error("Horário fora do atendimento da barbearia.");
  }
  const off = await tx.timeOff.findFirst({ where: {
    OR: [{ professionalId: null }, { professionalId: params.professionalId }],
    startsAt: { lt: localInstant(params.day, end, params.timezone) },
    endsAt: { gt: localInstant(params.day, params.minute, params.timezone) },
  } });
  if (off) throw new Error("Profissional indisponível nesse horário.");
}

/**
 * Free slots for one day.
 *
 * Considers opening hours (a professional's own hours override the shop's),
 * lunch break, existing appointments, time off, and the shop's minimum notice.
 * A slot only counts when the whole service fits before closing time.
 */
export async function findAvailableSlots(params: {
  tenantId: string;
  timezone: string;
  day: string;
  durationMinutes: number;
  slotIntervalMinutes: number;
  minNoticeMinutes: number;
  professionalId?: string;
  /** Ignore this appointment when re-scheduling it. */
  excludeAppointmentId?: string;
}): Promise<Slot[]> {
  const {
    tenantId,
    timezone,
    day,
    durationMinutes,
    slotIntervalMinutes,
    minNoticeMinutes,
    professionalId,
    excludeAppointmentId,
  } = params;

  const weekday = weekdayOf(day, timezone);
  const dayStart = localInstant(day, 0, timezone);
  const dayEnd = localInstant(day, 24 * 60, timezone);
  const earliest = new Date(Date.now() + minNoticeMinutes * 60_000);

  return withTenant(tenantId, async (tx) => {
    const professionals = await tx.professional.findMany({
      where: { active: true, ...(professionalId ? { id: professionalId } : {}) },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    });
    if (professionals.length === 0) return [];

    const hours = await tx.businessHours.findMany({ where: { weekday } });
    const shopHours = hours.find((h) => h.professionalId === null);

    const appointments = await tx.appointment.findMany({
      where: {
        startsAt: { lt: dayEnd }, endsAt: { gt: dayStart },
        status: { notIn: ["CANCELLED", "NO_SHOW"] },
        ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      },
      select: { professionalId: true, startsAt: true, endsAt: true },
    });

    const timeOff = await tx.timeOff.findMany({
      where: { startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } },
      select: { professionalId: true, startsAt: true, endsAt: true },
    });

    const slots: Slot[] = [];

    for (const pro of professionals) {
      const schedule = hours.find((h) => h.professionalId === pro.id) ?? shopHours;
      if (!schedule || schedule.closed) continue;

      for (
        let minute = schedule.opensAt;
        minute + durationMinutes <= schedule.closesAt;
        minute += slotIntervalMinutes
      ) {
        const startsAt = localInstant(day, minute, timezone);
        const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);

        if (startsAt < earliest) continue;

        if (schedule.breakStart !== null && schedule.breakEnd !== null) {
          const breakStart = localInstant(day, schedule.breakStart, timezone);
          const breakEnd = localInstant(day, schedule.breakEnd, timezone);
          if (overlaps(startsAt, endsAt, breakStart, breakEnd)) continue;
        }

        const busy = appointments.some(
          (a) =>
            a.professionalId === pro.id && overlaps(startsAt, endsAt, a.startsAt, a.endsAt),
        );
        if (busy) continue;

        const off = timeOff.some(
          (t) =>
            (t.professionalId === null || t.professionalId === pro.id) &&
            overlaps(startsAt, endsAt, t.startsAt, t.endsAt),
        );
        if (off) continue;

        slots.push({
          professionalId: pro.id,
          professionalName: pro.name,
          startsAt,
          endsAt,
        });
      }
    }

    return slots.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  });
}

/** Read check only. Writers must lock and assert availability in their transaction. */
export async function isSlotFree(params: {
  tenantId: string;
  professionalId: string;
  startsAt: Date;
  endsAt: Date;
  excludeAppointmentId?: string;
}) {
  const { tenantId, professionalId, startsAt, endsAt, excludeAppointmentId } = params;
  return withTenant(tenantId, async (tx) => {
    const clash = await tx.appointment.findFirst({
      where: {
        professionalId,
        status: { notIn: ["CANCELLED", "NO_SHOW"] },
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
        ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      },
      select: { id: true },
    });
    return clash === null;
  });
}
