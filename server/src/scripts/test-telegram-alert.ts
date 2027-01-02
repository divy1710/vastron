import '../config/env';
import { prisma } from '../config/prisma';
import { telegramService } from '../modules/notifications/telegram.service';

async function main() {
  console.log('Bot configured:', telegramService.isBotConfigured());
  const factory = await prisma.factory.findFirst({
    where: { telegramChatId: { not: null } },
    select: { id: true, name: true, telegramEnabled: true, telegramChatId: true },
  });

  if (!factory || !factory.telegramChatId) {
    console.log('No factory has telegramChatId configured in DB yet.');
    await prisma.$disconnect();
    return;
  }

  console.log(`Testing live Telegram delivery for factory "${factory.name}" (enabled=${factory.telegramEnabled})...`);
  const res = await telegramService.sendTestNotification(factory.id);
  console.log('Live Telegram test delivered! messageId:', res.messageId);
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('Live Telegram test failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
