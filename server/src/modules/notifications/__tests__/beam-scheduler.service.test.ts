import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  BeamSchedulerService,
  getDueScheduleSlots,
  getIstDateAndTime,
  isCriticalBeam,
} from '../beam-scheduler.service';
import { telegramService } from '../telegram.service';
import { prisma } from '../../../config/prisma';

describe('BeamSchedulerService (9 AM & 7 PM IST Scheduled Reports)', () => {
  let scheduler: BeamSchedulerService;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.TELEGRAM_BOT_TOKEN = 'test-bot-token-123';
    scheduler = new BeamSchedulerService();
  });

  it('1 & 2 & 3. Detects 9 AM and 7 PM IST slots and handles IST date rollover accurately', () => {
    // 09:00 IST = 03:30 UTC
    const nineAmIst = new Date('2027-01-02T03:30:00Z');
    expect(getDueScheduleSlots(nineAmIst)).toEqual({
      reportDate: '2027-01-02',
      slots: ['MORNING_0900'],
    });

    // 19:00 IST = 13:30 UTC
    const sevenPmIst = new Date('2027-01-02T13:30:00Z');
    expect(getDueScheduleSlots(sevenPmIst)).toEqual({
      reportDate: '2027-01-02',
      slots: ['EVENING_1900'],
    });

    // 00:15 IST on Jan 3 = 18:45 UTC on Jan 2
    const midnightIst = getIstDateAndTime(new Date('2027-01-02T18:45:00Z'));
    expect(midnightIst.reportDate).toBe('2027-01-03');
    expect(midnightIst.hour).toBe(0);
  });

  it('4 & 5 & 6. Formats empty report, multiple low beams, and classifies critical beams (< 24 hrs)', () => {
    expect(isCriticalBeam(300, 400)).toBe(true); // 18 hours < 24
    expect(isCriticalBeam(400, 400)).toBe(false); // 24 hours >= 24
    expect(isCriticalBeam(300, null)).toBe(false);

    const emptyMsg = scheduler.formatScheduledReport({
      factoryName: 'SBKT',
      slot: 'MORNING_0900',
      reportDateFormatted: '02 January 2027',
      lowBeams: [],
    });
    expect(emptyMsg).toContain('VASTRON | BEAM STATUS REPORT');
    expect(emptyMsg).toContain('Time: 09:00 AM');
    expect(emptyMsg).toContain('STATUS: NORMAL');
    expect(emptyMsg).toContain('Total Low Meter Beams: 0');
    expect(emptyMsg).toContain('VASTRON | Textile Management System');

    const fullMsg = scheduler.formatScheduledReport({
      factoryName: 'SBKT',
      slot: 'EVENING_1900',
      reportDateFormatted: '02 January 2027',
      lowBeams: [
        {
          beamId: 'b1',
          beamNumber: 'A1585',
          machineNumber: '08',
          qualityName: '21/50',
          remainingMeters: 400,
          thresholdMeters: 500,
          avgDailyProduction: 500,
          estimatedBhidan: '19 Hours 12 Minutes',
          hoursRemaining: 19.2,
          isCritical: true,
        },
        {
          beamId: 'b2',
          beamNumber: 'A1579',
          machineNumber: '12',
          qualityName: '21/50',
          remainingMeters: 850,
          thresholdMeters: 1000,
          avgDailyProduction: 400,
          estimatedBhidan: '2 Days 3 Hours',
          hoursRemaining: 51,
          isCritical: false,
        },
      ],
    });
    expect(fullMsg).toContain('Time: 07:00 PM');
    expect(fullMsg).toContain('LOW METER BEAMS');
    expect(fullMsg).toContain('1. Beam No.: A1585');
    expect(fullMsg).toContain('Estimated Bhidan: 19 Hours 12 Minutes');
    expect(fullMsg).toContain('Total Low Meter Beams: 2');
    expect(fullMsg).toContain('Critical Beams: 1');
    expect(fullMsg).toContain('VASTRON | Textile Management System');
  });

  it('7. Prevents duplicate report after backend restart when already SENT', async () => {
    vi.spyOn(prisma.scheduledBeamReportLog, 'findUnique').mockResolvedValue({
      id: 'log-1',
      status: 'SENT',
      attemptCount: 1,
      updatedAt: new Date(),
    } as any);
    const sendSpy = vi.spyOn(telegramService, 'sendMessage');

    const res = await scheduler.executeFactoryScheduledReport({
      factory: { id: 'f1', name: 'SBKT', telegramEnabled: true, telegramChatId: '-1001' },
      reportDate: '2027-01-02',
      slot: 'MORNING_0900',
    });

    expect(res.status).toBe('SKIPPED');
    expect(sendSpy).not.toHaveBeenCalled();
  });

  it('8. Handles Telegram failure (does not mark SENT) and allows controlled retry', async () => {
    vi.spyOn(prisma.scheduledBeamReportLog, 'findUnique').mockResolvedValue(null);
    vi.spyOn(prisma.scheduledBeamReportLog, 'create').mockResolvedValue({} as any);
    const updateSpy = vi.spyOn(prisma.scheduledBeamReportLog, 'update').mockResolvedValue({} as any);
    vi.spyOn(scheduler, 'collectFactoryLowBeams').mockResolvedValue([]);
    vi.spyOn(telegramService, 'sendMessage').mockRejectedValue(new Error('Network timeout'));

    const res1 = await scheduler.executeFactoryScheduledReport({
      factory: { id: 'f1', name: 'SBKT', telegramEnabled: true, telegramChatId: '-1001' },
      reportDate: '2027-01-02',
      slot: 'EVENING_1900',
    });

    expect(res1.status).toBe('FAILED');
    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'FAILED', errorMessage: 'Network timeout' }),
      }),
    );

    // Retry when FAILED and attemptCount < 3
    vi.spyOn(prisma.scheduledBeamReportLog, 'findUnique').mockResolvedValue({
      id: 'log-1',
      status: 'FAILED',
      attemptCount: 1,
      updatedAt: new Date(),
    } as any);
    vi.spyOn(prisma.scheduledBeamReportLog, 'updateMany').mockResolvedValue({ count: 1 });
    vi.spyOn(telegramService, 'sendMessage').mockResolvedValue({ messageId: '555' });

    const res2 = await scheduler.executeFactoryScheduledReport({
      factory: { id: 'f1', name: 'SBKT', telegramEnabled: true, telegramChatId: '-1001' },
      reportDate: '2027-01-02',
      slot: 'EVENING_1900',
    });

    expect(res2.status).toBe('SENT');
    expect(res2.messageId).toBe('555');
  });
});
