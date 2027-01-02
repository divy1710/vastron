import '../config/env';
import { prisma } from '../config/prisma';
import { telegramService } from '../modules/notifications/telegram.service';
import { beamSchedulerService } from '../modules/notifications/beam-scheduler.service';

async function main() {
  console.log('Bot configured:', telegramService.isBotConfigured());
  const factory = await prisma.factory.findFirst({
    where: { telegramChatId: { not: null }, telegramEnabled: true },
    select: { id: true, name: true, telegramEnabled: true, telegramChatId: true },
  });

  if (!factory || !factory.telegramChatId) {
    console.log('No factory has telegramEnabled=true and telegramChatId configured.');
    await prisma.$disconnect();
    return;
  }

  const testDate = '1999-01-01';
  // Ensure clean slate for synthetic test date
  await prisma.scheduledBeamReportLog.deleteMany({
    where: { factoryId: factory.id, reportDate: testDate },
  });

  console.log(`1. Testing live MORNING_0900 report for "${factory.name}"...`);
  const morningRes = await beamSchedulerService.executeFactoryScheduledReport({
    factory,
    reportDate: testDate,
    slot: 'MORNING_0900',
  });
  console.log('   MORNING_0900 result:', morningRes);

  console.log(`2. Testing live EVENING_1900 report for "${factory.name}"...`);
  const eveningRes = await beamSchedulerService.executeFactoryScheduledReport({
    factory,
    reportDate: testDate,
    slot: 'EVENING_1900',
  });
  console.log('   EVENING_1900 result:', eveningRes);

  console.log('3. Testing duplicate prevention on restart/re-run...');
  const dupRes = await beamSchedulerService.executeFactoryScheduledReport({
    factory,
    reportDate: testDate,
    slot: 'MORNING_0900',
  });
  console.log('   Duplicate re-run result:', dupRes);

  // Clean up synthetic test date rows
  await prisma.scheduledBeamReportLog.deleteMany({
    where: { factoryId: factory.id, reportDate: testDate },
  });

  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('Live scheduled test failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
