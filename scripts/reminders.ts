// Sendera — script de recordatorios de quedadas próximas (Fase 4).
//
// Lista las quedadas ABIERTA de las próximas 24 h con sus inscritos
// confirmados y, si el SMTP está configurado, les envía un email de
// recordatorio. Sin SMTP, solo lista y registra en log.
//
// Uso:
//   npm run reminders
//   # o: npx tsx scripts/reminders.ts
//
// Para programarlo: un cron externo que ejecute este comando una vez
// al día (por ejemplo, el cron de Render o una tarea programada).
// No se ejecuta solo: el servidor no programa recordatorios por sí
// mismo.
import { isMailConfigured } from '../src/lib/mail';
import { prisma } from '../src/lib/prisma';
import { getUpcomingMeetups, sendReminders } from '../src/lib/reminders';

async function main() {
  const meetups = await getUpcomingMeetups(24);
  console.log(`Quedadas en las próximas 24 h: ${meetups.length}`);
  for (const meetup of meetups) {
    console.log(
      `- ${meetup.route.title} (${meetup.dateTime.toISOString()}), ` +
        `${meetup.meetingPoint}, ${meetup.registrations.length} inscritos confirmados`,
    );
  }
  if (!isMailConfigured()) {
    console.log('SMTP no configurado: solo se listan las quedadas, no se envía ningún email.');
    return;
  }
  const result = await sendReminders(24);
  console.log(`Recordatorios enviados: ${result.sent}, omitidos: ${result.skipped}`);
}

main()
  .catch((err) => {
    console.error('Error en los recordatorios:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
