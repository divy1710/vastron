import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BeamStatus } from '@prisma/client';
import { TelegramService, formatBhidanDuration } from '../telegram.service';
import { prisma } from '../../../config/prisma';

function makeBeam(overrides: Record<string, unknown> = {}) {
  return {
    id: 'beam-1',
    beamNumber: 'A1579',
    factoryId: 'factory-1',
    remainingLengthMeters: 850,
    alertAtMeters: 1000,
    status: BeamStatus.LOADED,
    isActive: true,
    loadedMachineId: 'machine-12',
    loadedMachineNumber: '12',
    lowMeterNotifiedAt: null,
    factory: {
      id: 'factory-1',
      name: 'SHREE BRAHMANIKRUPA TEXTILE',
      telegramEnabled: true,
      telegramChatId: '-100111222333',
    },
    fabric: {
      name: '21/50',
      code: '',
    },
    ...overrides,
  };
}

describe('TelegramService Low Beam Alerts & Bhidan Estimation', () => {
  let service: TelegramService;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.TELEGRAM_BOT_TOKEN = 'test-bot-token-123';
    service = new TelegramService();
  });

  it('1. Beam above threshold sends no notification', async () => {
    vi.spyOn(prisma.beam, 'findMany').mockResolvedValue([
      makeBeam({ remainingLengthMeters: 1200, alertAtMeters: 1000 }) as any,
    ]);
    const sendSpy = vi.spyOn(service, 'sendMessage').mockResolvedValue({ messageId: '1' });

    await service.evaluateAndNotifyBeams(['beam-1']);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('2. Beam reaches threshold sends formatted notification with Bhidan estimation and logs SENT', async () => {
    vi.spyOn(prisma.beam, 'findMany').mockResolvedValue([
      makeBeam({ remainingLengthMeters: 850, alertAtMeters: 1000 }) as any,
    ]);
    vi.spyOn(prisma.beam, 'updateMany').mockResolvedValue({ count: 1 });
    vi.spyOn(service, 'estimateMachineBhidan').mockResolvedValue({
      avgDailyProduction: 400,
      activeDaysCount: 7,
      estimatedBhidanText: '2 Days 3 Hours',
    });
    const sendSpy = vi.spyOn(service, 'sendMessage').mockResolvedValue({ messageId: '99' });
    const logSpy = vi.spyOn(prisma.telegramAlertLog, 'create').mockResolvedValue({} as any);

    await service.evaluateAndNotifyBeams(['beam-1']);

    expect(sendSpy).toHaveBeenCalledTimes(1);
    const [chatId, text] = sendSpy.mock.calls[0];
    expect(chatId).toBe('-100111222333');
    expect(text).toContain('⚠️ LOW BEAM METER ALERT');
    expect(text).toContain('Beam No: A1579');
    expect(text).toContain('Machine No: 12');
    expect(text).toContain('Remaining Meters: 850 m');
    expect(text).toContain('Low Meter Threshold: 1,000 m');
    expect(text).toContain('📊 BHIDAN ESTIMATION');
    expect(text).toContain('Average Production: 400 m/day');
    expect(text).toContain('Estimated Remaining Time: 2 Days 3 Hours');
    expect(text).toContain('Expected Bhidan: Approximately 2 Days 3 Hours.');
    expect(logSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          beamId: 'beam-1',
          status: 'SENT',
          telegramMessageId: '99',
          averageProduction: 400,
          estimatedBhidan: '2 Days 3 Hours',
        }),
      }),
    );
  });

  it('3 & 4. Prevents duplicate notifications on concurrent/repeated updates', async () => {
    vi.spyOn(prisma.beam, 'findMany').mockResolvedValue([makeBeam() as any]);
    vi.spyOn(prisma.beam, 'updateMany').mockResolvedValue({ count: 0 });
    const sendSpy = vi.spyOn(service, 'sendMessage').mockResolvedValue({ messageId: '100' });

    await service.evaluateAndNotifyBeams(['beam-1', 'beam-1']);
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('5. Converts remaining meters / avg daily production into Days & Hours accurately', () => {
    expect(formatBhidanDuration(850, 400)).toBe('2 Days 3 Hours');
    expect(formatBhidanDuration(200, 400)).toBe('0 Days 12 Hours');
    expect(formatBhidanDuration(400, 400)).toBe('1 Day 0 Hours');
    expect(formatBhidanDuration(850, 0)).toBe('Insufficient Production Data');
    expect(formatBhidanDuration(850, null)).toBe('Insufficient Production Data');
  });

  it('6. Calculates 7-day average daily production across Day + Night shifts without double counting', async () => {
    // 2 active days, each with Day (200m) + Night (200m) = 400m/day
    vi.spyOn(prisma.productionEntry, 'findMany').mockResolvedValue([
      { productionDate: new Date('2027-01-01T00:00:00Z'), actualProductionMeters: 200 },
      { productionDate: new Date('2027-01-01T00:00:00Z'), actualProductionMeters: 200 },
      { productionDate: new Date('2026-12-31T00:00:00Z'), actualProductionMeters: 200 },
      { productionDate: new Date('2026-12-31T00:00:00Z'), actualProductionMeters: 200 },
    ] as any);

    const est = await service.estimateMachineBhidan('factory-1', 'machine-12', '12', 850);
    expect(est.activeDaysCount).toBe(2);
    expect(est.avgDailyProduction).toBe(400);
    expect(est.estimatedBhidanText).toBe('2 Days 3 Hours');
  });

  it('7. Handles insufficient/zero production data gracefully without divide-by-zero', async () => {
    vi.spyOn(prisma.productionEntry, 'findMany').mockResolvedValue([]);

    const est = await service.estimateMachineBhidan('factory-1', 'machine-12', '12', 850);
    expect(est.avgDailyProduction).toBeNull();
    expect(est.estimatedBhidanText).toBe('Insufficient Production Data');

    const msg = service.formatLowBeamMessage({
      factoryName: 'SBKT',
      beamNumber: 'A1579',
      machineNumber: '12',
      remainingMeters: 850,
      thresholdMeters: 1000,
      averageProduction: est.avgDailyProduction,
      estimatedBhidan: est.estimatedBhidanText,
    });
    expect(msg).toContain('Average Production: Insufficient Production Data');
    expect(msg).toContain('Estimated Remaining Time: Insufficient Production Data');
  });

  it('8 & 9. Different beams and different factories send isolated notifications', async () => {
    vi.spyOn(prisma.beam, 'findMany').mockResolvedValue([
      makeBeam({
        id: 'beam-A',
        beamNumber: 'B101',
        factoryId: 'factory-A',
        factory: { id: 'factory-A', name: 'Factory A', telegramEnabled: true, telegramChatId: '-100AAA' },
      }) as any,
      makeBeam({
        id: 'beam-B',
        beamNumber: 'B202',
        factoryId: 'factory-B',
        factory: { id: 'factory-B', name: 'Factory B', telegramEnabled: true, telegramChatId: '-100BBB' },
      }) as any,
    ]);
    vi.spyOn(prisma.beam, 'updateMany').mockResolvedValue({ count: 1 });
    vi.spyOn(service, 'estimateMachineBhidan').mockResolvedValue({
      avgDailyProduction: 400,
      activeDaysCount: 7,
      estimatedBhidanText: '2 Days 3 Hours',
    });
    const sendSpy = vi.spyOn(service, 'sendMessage').mockResolvedValue({ messageId: '101' });
    vi.spyOn(prisma.telegramAlertLog, 'create').mockResolvedValue({} as any);

    await service.evaluateAndNotifyBeams(['beam-A', 'beam-B']);

    expect(sendSpy).toHaveBeenCalledTimes(2);
    expect(sendSpy.mock.calls[0][0]).toBe('-100AAA');
    expect(sendSpy.mock.calls[1][0]).toBe('-100BBB');
  });

  it('10. Telegram API failure logs FAILED and rolls back eligibility for retry', async () => {
    vi.spyOn(prisma.beam, 'findMany').mockResolvedValue([makeBeam() as any]);
    vi.spyOn(prisma.beam, 'updateMany').mockResolvedValue({ count: 1 });
    vi.spyOn(service, 'estimateMachineBhidan').mockResolvedValue({
      avgDailyProduction: 400,
      activeDaysCount: 7,
      estimatedBhidanText: '2 Days 3 Hours',
    });
    vi.spyOn(service, 'sendMessage').mockRejectedValue(new Error('Telegram API error: Bad Request'));
    const rollbackSpy = vi.spyOn(prisma.beam, 'update').mockResolvedValue({} as any);
    const logSpy = vi.spyOn(prisma.telegramAlertLog, 'create').mockResolvedValue({} as any);

    await service.evaluateAndNotifyBeams(['beam-1']);

    expect(rollbackSpy).toHaveBeenCalledWith({
      where: { id: 'beam-1' },
      data: { lowMeterNotifiedAt: null, lowMeterNotifiedRemaining: null },
    });
    expect(logSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'FAILED',
          errorMessage: 'Telegram API error: Bad Request',
        }),
      }),
    );
  });
});
