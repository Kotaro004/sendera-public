// Sendera — recordatorios de quedadas próximas (Fase 4).
//
// Lista las quedadas ABIERTA de las próximas `hours` horas (por
// defecto 24) con sus inscritos CONFIRMADA, y les envía un email
// de recordatorio si el SMTP está configurado. Sin SMTP, solo se
// listan y se registra en log: nunca falla por falta de email.
//
// Lo usa el script `scripts/reminders.ts` (npm run reminders),
// pensado para programarlo con un cron externo (por ejemplo, el
// cron de Render o una tarea programada) o ejecutarlo a mano.
import type { Transporter } from 'nodemailer';
import { prisma } from './prisma';
import { sendReminderEmail } from './mail';

export async function getUpcomingMeetups(hours = 24) {
  const now = new Date();
  const until = new Date(now.getTime() + hours * 60 * 60 * 1000);
  return prisma.meetup.findMany({
    where: { status: 'ABIERTA', dateTime: { gt: now, lte: until } },
    orderBy: { dateTime: 'asc' },
    include: {
      route: { select: { id: true, title: true, zone: true } },
      organizer: { select: { id: true, name: true } },
      registrations: {
        where: { status: 'CONFIRMADA' },
        include: { user: { select: { id: true, name: true, email: true } } },
      },
    },
  });
}

export type UpcomingMeetup = Awaited<ReturnType<typeof getUpcomingMeetups>>[number];

export async function sendReminders(hours = 24, transport?: Transporter) {
  const meetups = await getUpcomingMeetups(hours);
  let sent = 0;
  let skipped = 0;
  for (const meetup of meetups) {
    for (const registration of meetup.registrations) {
      const result = await sendReminderEmail(
        registration.user.email,
        registration.user.name,
        meetup.route.title,
        meetup.dateTime,
        meetup.meetingPoint,
        transport,
      );
      if (result.sent) {
        sent += 1;
      } else {
        skipped += 1;
      }
    }
  }
  return { meetups: meetups.length, sent, skipped };
}
