import { BeamStatus, Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { toNum } from '../../utils/decimal';
import {
  telegramService,
  formatIstReportDate,
} from './telegram.service';

export type ScheduleSlot = 'MORNING_0900' | 'EVENING_1900';

export const SCHEDULE_TIME_LABELS: Record<ScheduleSlot, string> = {
  MORNING_0900: '09:00 AM',
  EVENING_1900: '07:00 PM',
};

export interface ScheduledBeamItem {
  beamId: string;
  beamNumber: string;
  machineNumber: string | null;
  qualityName: string | null;
  remainingMeters: number;
  thresholdMeters: number;
  avgDailyProduction: number | null;
  estimatedBhidan: string;
  hoursRemaining: number;
  isCritical: boolean;
}

export function getIstDateAndTime(now: Date = new Date()): {
  reportDate: string;
  hour: number;
  minute: number;
  formattedDateTime: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const year = get('year');
  const month = get('month');
  const day = get('day');
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));

  const formattedDateTime = now.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  return {
    reportDate: `${year}-${month}-${day}`,
    hour,
    minute,
    formattedDateTime,
  };
}

/**
 * Returns schedule slots currently due in Asia/Kolkata (IST) with a 4-hour
 * catch-up window so Render restarts/redeploys never miss 9 AM or 7 PM.
 */
export function getDueScheduleSlots(now: Date = new Date()): {
  reportDate: string;
  slots: ScheduleSlot[];
} {
  const { reportDate, hour } = getIstDateAndTime(now);
  const slots: ScheduleSlot[] = [];

  if (hour >= 9 && hour < 13) {
    slots.push('MORNING_0900');
  }
  if (hour >= 19 && hour < 23) {
    slots.push('EVENING_1900');
  }

  return { reportDate, slots };
}

export function isCriticalBeam(
  remainingMeters: number,
  avgDailyProduction: number | null,
): boolean {
  if (!avgDailyProduction || avgDailyProduction <= 0) return false;
  const hoursRemaining = (remainingMeters / avgDailyProduction) * 24;
  return hoursRemaining < 24;
}

export class BeamSchedulerService {
  private timer: NodeJS.Timeout | null = null;
  private isRunning = false;

  public start(): void {
    if (this.timer) return;
    // Run startup catch-up check after short delay, then every 60 seconds
    setTimeout(() => {
      void this.runDueScheduledReports();
    }, 5000);
    this.timer = setInterval(() => {
      void this.runDueScheduledReports();
    }, 60_000);
    console.log('⏰  Beam Status Telegram Scheduler active (09:00 AM & 07:00 PM IST)');
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public formatScheduledReport(params: {
    factoryName: string;
    slot: ScheduleSlot;
    reportDateFormatted: string;
    lowBeams: ScheduledBeamItem[];
  }): string {
    const { factoryName, slot, reportDateFormatted, lowBeams } = params;
    const timeLabel = SCHEDULE_TIME_LABELS[slot];

    if (lowBeams.length === 0) {
      return [
        'VASTRON | BEAM STATUS REPORT',
        '',
        `Factory: ${factoryName}`,
        `Date: ${reportDateFormatted}`,
        `Time: ${timeLabel}`,
        '',
        'STATUS: NORMAL',
        '',
        'All active beams are currently above their respective low-meter thresholds.',
        '',
        'Total Low Meter Beams: 0',
        '',
        'No immediate beam replacement is required.',
        '',
        'VASTRON | Textile Management System',
      ].join('\n');
    }

    const criticalCount = lowBeams.filter((b) => b.isCritical).length;

    const beamBlocks = lowBeams.map((b, idx) => {
      const remStr = b.remainingMeters.toLocaleString('en-IN', { maximumFractionDigits: 2 });
      const threshStr = b.thresholdMeters.toLocaleString('en-IN', { maximumFractionDigits: 2 });
      const avgStr =
        b.avgDailyProduction && b.avgDailyProduction > 0
          ? `${b.avgDailyProduction.toLocaleString('en-IN', { maximumFractionDigits: 2 })} m/day`
          : 'Estimation Unavailable';

      return [
        `${idx + 1}. Beam No.: ${b.beamNumber}`,
        `   Machine No.: ${b.machineNumber || '—'}`,
        ...(b.qualityName ? [`   Quality: ${b.qualityName}`] : []),
        `   Remaining: ${remStr} m`,
        `   Threshold: ${threshStr} m`,
        `   Average Production: ${avgStr}`,
        `   Estimated Bhidan: ${b.estimatedBhidan}`,
      ].join('\n');
    });

    return [
      'VASTRON | BEAM STATUS REPORT',
      '',
      `Factory: ${factoryName}`,
      `Date: ${reportDateFormatted}`,
      `Time: ${timeLabel}`,
      '',
      'LOW METER BEAMS',
      '━━━━━━━━━━━━━━━━━━',
      ...beamBlocks,
      '━━━━━━━━━━━━━━━━━━',
      '',
      'SUMMARY',
      `Total Low Meter Beams: ${lowBeams.length}`,
      `Critical Beams: ${criticalCount}`,
      '',
      'Please arrange the next beams accordingly.',
      '',
      'VASTRON | Textile Management System',
    ].join('\n');
  }

  public async collectFactoryLowBeams(factoryId: string): Promise<ScheduledBeamItem[]> {
    const activeLoadedBeams = await prisma.beam.findMany({
      where: {
        factoryId,
        isActive: true,
        status: BeamStatus.LOADED,
      },
      include: {
        fabric: { select: { name: true, code: true } },
      },
      orderBy: [{ loadedMachineNumber: 'asc' }, { beamNumber: 'asc' }],
    });

    const lowBeams: ScheduledBeamItem[] = [];
    for (const beam of activeLoadedBeams) {
      const remaining = toNum(beam.remainingLengthMeters);
      const threshold = toNum(beam.alertAtMeters, 500);
      if (remaining > threshold) continue;

      const bhidan = await telegramService.estimateMachineBhidan(
        factoryId,
        beam.loadedMachineId,
        beam.loadedMachineNumber,
        remaining,
      );

      const qualityName = beam.fabric
        ? beam.fabric.code
          ? `${beam.fabric.name} (${beam.fabric.code})`
          : beam.fabric.name
        : null;

      const hoursRemaining =
        bhidan.avgDailyProduction && bhidan.avgDailyProduction > 0
          ? (remaining / bhidan.avgDailyProduction) * 24
          : Number.POSITIVE_INFINITY;

      lowBeams.push({
        beamId: beam.id,
        beamNumber: beam.beamNumber,
        machineNumber: beam.loadedMachineNumber ?? null,
        qualityName,
        remainingMeters: remaining,
        thresholdMeters: threshold,
        avgDailyProduction: bhidan.avgDailyProduction,
        estimatedBhidan: bhidan.estimatedBhidanText,
        hoursRemaining,
        isCritical: isCriticalBeam(remaining, bhidan.avgDailyProduction),
      });
    }

    // Sort by shortest estimated remaining time first
    lowBeams.sort((a, b) => a.hoursRemaining - b.hoursRemaining || a.remainingMeters - b.remainingMeters);

    return lowBeams;
  }

  public async executeFactoryScheduledReport(params: {
    factory: { id: string; name: string; telegramEnabled: boolean; telegramChatId: string | null };
    reportDate: string;
    slot: ScheduleSlot;
    now?: Date;
  }): Promise<{ status: 'SENT' | 'SKIPPED' | 'FAILED'; messageId?: string; error?: string }> {
    const { factory, reportDate, slot } = params;
    const now = params.now ?? new Date();

    if (!factory.telegramEnabled || !factory.telegramChatId?.trim() || !telegramService.isBotConfigured()) {
      return { status: 'SKIPPED' };
    }

    const executionKey = `${factory.id}:${reportDate}:${slot}`;
    const existing = await prisma.scheduledBeamReportLog.findUnique({
      where: { executionKey },
    });

    if (existing) {
      if (existing.status === 'SENT') {
        return { status: 'SKIPPED' };
      }
      if (existing.status === 'PROCESSING') {
        const ageMs = now.getTime() - existing.updatedAt.getTime();
        if (ageMs < 5 * 60_000) {
          return { status: 'SKIPPED' };
        }
      }
      if (existing.status === 'FAILED' && existing.attemptCount >= 3) {
        return { status: 'SKIPPED' };
      }

      const claimed = await prisma.scheduledBeamReportLog.updateMany({
        where: {
          executionKey,
          status: existing.status,
          attemptCount: { lt: 3 },
        },
        data: {
          status: 'PROCESSING',
          attemptCount: { increment: 1 },
        },
      });
      if (claimed.count === 0) {
        return { status: 'SKIPPED' };
      }
    } else {
      try {
        await prisma.scheduledBeamReportLog.create({
          data: {
            factoryId: factory.id,
            reportDate,
            scheduleSlot: slot,
            executionKey,
            status: 'PROCESSING',
            attemptCount: 1,
          },
        });
      } catch (err) {
        if (
          err instanceof Prisma.PrismaClientKnownRequestError &&
          err.code === 'P2002'
        ) {
          return { status: 'SKIPPED' };
        }
        throw err;
      }
    }

    let lowBeamCount = 0;
    let criticalBeamCount = 0;

    try {
      const lowBeams = await this.collectFactoryLowBeams(factory.id);
      lowBeamCount = lowBeams.length;
      criticalBeamCount = lowBeams.filter((b) => b.isCritical).length;

      const reportDateFormatted = formatIstReportDate(now);
      const text = this.formatScheduledReport({
        factoryName: factory.name,
        slot,
        reportDateFormatted,
        lowBeams,
      });

      const sent = await telegramService.sendMessage(factory.telegramChatId, text);

      await prisma.scheduledBeamReportLog.update({
        where: { executionKey },
        data: {
          status: 'SENT',
          lowBeamCount,
          criticalBeamCount,
          telegramMessageId: sent.messageId || null,
          errorMessage: null,
          sentAt: new Date(),
        },
      });

      return { status: 'SENT', messageId: sent.messageId };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unknown Telegram delivery error';
      await prisma.scheduledBeamReportLog
        .update({
          where: { executionKey },
          data: {
            status: 'FAILED',
            lowBeamCount,
            criticalBeamCount,
            errorMessage: errMsg,
          },
        })
        .catch(() => {});

      return { status: 'FAILED', error: errMsg };
    }
  }

  public async runDueScheduledReports(now: Date = new Date()): Promise<{
    reportDate: string;
    slotsChecked: ScheduleSlot[];
    sent: number;
    skipped: number;
    failed: number;
  }> {
    if (this.isRunning || !telegramService.isBotConfigured()) {
      return { reportDate: '', slotsChecked: [], sent: 0, skipped: 0, failed: 0 };
    }

    this.isRunning = true;
    try {
      const { reportDate, slots } = getDueScheduleSlots(now);
      if (slots.length === 0) {
        return { reportDate, slotsChecked: [], sent: 0, skipped: 0, failed: 0 };
      }

      const factories = await prisma.factory.findMany({
        where: {
          isActive: true,
          telegramEnabled: true,
          telegramChatId: { not: null },
        },
        select: {
          id: true,
          name: true,
          telegramEnabled: true,
          telegramChatId: true,
        },
      });

      let sent = 0;
      let skipped = 0;
      let failed = 0;

      for (const slot of slots) {
        for (const factory of factories) {
          const res = await this.executeFactoryScheduledReport({
            factory,
            reportDate,
            slot,
            now,
          });
          if (res.status === 'SENT') sent++;
          else if (res.status === 'FAILED') failed++;
          else skipped++;
        }
      }

      return { reportDate, slotsChecked: slots, sent, skipped, failed };
    } catch (err) {
      console.error('Scheduled beam report error:', err);
      return { reportDate: '', slotsChecked: [], sent: 0, skipped: 0, failed: 0 };
    } finally {
      this.isRunning = false;
    }
  }
}

export const beamSchedulerService = new BeamSchedulerService();
