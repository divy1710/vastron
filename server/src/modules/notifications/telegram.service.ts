import { BeamStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { toNum } from '../../utils/decimal';
import { ApiError } from '../../utils/ApiError';

export interface LowBeamMessageParams {
  factoryName: string;
  beamNumber: string;
  machineNumber?: string | null;
  qualityName?: string | null;
  remainingMeters: number;
  thresholdMeters: number;
  averageProduction?: number | null;
  estimatedBhidan?: string | null;
  sentAt?: Date;
}

export interface BhidanEstimate {
  avgDailyProduction: number | null;
  activeDaysCount: number;
  estimatedBhidanText: string;
}

export function formatBhidanDuration(
  remainingMeters: number,
  avgDailyProduction: number | null,
): string {
  if (!avgDailyProduction || avgDailyProduction <= 0) {
    return 'Estimation Unavailable';
  }
  if (remainingMeters <= 0) {
    return '0 Hours 0 Minutes';
  }
  const totalMinutes = Math.max(0, Math.round((remainingMeters / avgDailyProduction) * 24 * 60));
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    const base = `${days} Day${days === 1 ? '' : 's'} ${hours} Hour${hours === 1 ? '' : 's'}`;
    return minutes > 0 ? `${base} ${minutes} Minute${minutes === 1 ? '' : 's'}` : base;
  }
  if (hours > 0) {
    return `${hours} Hour${hours === 1 ? '' : 's'} ${minutes} Minute${minutes === 1 ? '' : 's'}`;
  }
  return `${minutes} Minute${minutes === 1 ? '' : 's'}`;
}

export function formatIstReportDate(now: Date = new Date()): string {
  return now.toLocaleDateString('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function formatIstReportTime(now: Date = new Date()): string {
  return now
    .toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .toUpperCase();
}

export class TelegramService {
  private get botToken(): string | undefined {
    return env.TELEGRAM_BOT_TOKEN || process.env['TELEGRAM_BOT_TOKEN'] || undefined;
  }

  public isBotConfigured(): boolean {
    return Boolean(this.botToken && this.botToken.trim().length > 0);
  }

  /**
   * Computes per-machine average daily production over up to the last 7 active
   * production days (excluding zero-production days and future-dated entries),
   * and converts remaining beam meters into Days & Hours Bhidan estimate.
   */
  public async estimateMachineBhidan(
    factoryId: string,
    machineId: string | null | undefined,
    machineNumber: string | null | undefined,
    remainingMeters: number,
  ): Promise<BhidanEstimate> {
    if (!machineId && !machineNumber) {
      return {
        avgDailyProduction: null,
        activeDaysCount: 0,
        estimatedBhidanText: 'Estimation Unavailable',
      };
    }

    const endOfToday = new Date();
    endOfToday.setUTCHours(23, 59, 59, 999);

    const entries = await prisma.productionEntry.findMany({
      where: {
        factoryId,
        ...(machineId
          ? { machineId }
          : { machineNumberSnapshot: machineNumber! }),
        productionDate: { lte: endOfToday },
        actualProductionMeters: { gt: 0 },
      },
      orderBy: { productionDate: 'desc' },
      select: {
        productionDate: true,
        actualProductionMeters: true,
      },
      take: 60, // Covers well over 7 active days (max 2 shifts/day)
    });

    if (!entries || entries.length === 0) {
      return {
        avgDailyProduction: null,
        activeDaysCount: 0,
        estimatedBhidanText: 'Estimation Unavailable',
      };
    }

    // Group by YYYY-MM-DD so Day + Night shifts on the same date count as 1 active day
    const dailyTotals = new Map<string, number>();
    for (const entry of entries) {
      const meters = toNum(entry.actualProductionMeters);
      if (meters <= 0) continue;
      const dateKey = entry.productionDate.toISOString().split('T')[0];
      dailyTotals.set(dateKey, (dailyTotals.get(dateKey) ?? 0) + meters);
    }

    const activeDays = Array.from(dailyTotals.entries())
      .filter(([, total]) => total > 0)
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 7);

    if (activeDays.length === 0) {
      return {
        avgDailyProduction: null,
        activeDaysCount: 0,
        estimatedBhidanText: 'Estimation Unavailable',
      };
    }

    const totalMeters = activeDays.reduce((sum, [, m]) => sum + m, 0);
    const avgDailyProduction = Number((totalMeters / activeDays.length).toFixed(2));

    if (avgDailyProduction <= 0) {
      return {
        avgDailyProduction: 0,
        activeDaysCount: activeDays.length,
        estimatedBhidanText: 'Estimation Unavailable',
      };
    }

    return {
      avgDailyProduction,
      activeDaysCount: activeDays.length,
      estimatedBhidanText: formatBhidanDuration(remainingMeters, avgDailyProduction),
    };
  }

  public formatLowBeamMessage(params: LowBeamMessageParams): string {
    const remStr = Number(params.remainingMeters).toLocaleString('en-IN', {
      maximumFractionDigits: 2,
    });
    const threshStr = Number(params.thresholdMeters).toLocaleString('en-IN', {
      maximumFractionDigits: 2,
    });

    const hasEstimate =
      params.averageProduction !== null &&
      params.averageProduction !== undefined &&
      params.averageProduction > 0 &&
      params.estimatedBhidan &&
      params.estimatedBhidan !== 'Estimation Unavailable';

    const avgStr = hasEstimate
      ? `${Number(params.averageProduction).toLocaleString('en-IN', {
          maximumFractionDigits: 2,
        })} m/day`
      : 'Estimation Unavailable';
    const bhidanStr = hasEstimate ? params.estimatedBhidan! : 'Estimation Unavailable';

    const sentAt = params.sentAt ?? new Date();
    const dateStr = formatIstReportDate(sentAt);
    const timeStr = formatIstReportTime(sentAt);

    const lines = [
      'VASTRON | LOW BEAM ALERT',
      '',
      `Factory: ${params.factoryName}`,
      `Date: ${dateStr}`,
      `Time: ${timeStr}`,
      '',
      'LOW METER BEAM',
      '━━━━━━━━━━━━━━━━━━',
      `1. Beam No.: ${params.beamNumber}`,
      `   Machine No.: ${params.machineNumber || '—'}`,
      ...(params.qualityName ? [`   Quality: ${params.qualityName}`] : []),
      `   Remaining: ${remStr} m`,
      `   Threshold: ${threshStr} m`,
      `   Average Production: ${avgStr}`,
      `   Estimated Bhidan: ${bhidanStr}`,
      '━━━━━━━━━━━━━━━━━━',
      '',
      'Please arrange the next beam accordingly.',
      '',
      'VASTRON | Textile Management System',
    ];

    return lines.join('\n');
  }

  public async sendMessage(
    chatId: string,
    text: string,
  ): Promise<{ messageId: string }> {
    const token = this.botToken?.trim();
    if (!token) {
      throw new ApiError(
        503,
        'Telegram Bot Token is not configured on the server (TELEGRAM_BOT_TOKEN).',
      );
    }

    const cleanChatId = chatId.trim();
    if (!cleanChatId) {
      throw new ApiError(400, 'Telegram Chat ID is required.');
    }

    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: cleanChatId,
        text,
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(10000),
    });

    const payload = (await response.json().catch(() => null)) as {
      ok?: boolean;
      description?: string;
      result?: { message_id?: number };
    } | null;

    if (!response.ok || !payload?.ok) {
      const reason = payload?.description || `HTTP ${response.status}`;
      throw new ApiError(502, `Telegram API error: ${reason}`);
    }

    return {
      messageId: payload.result?.message_id ? String(payload.result.message_id) : '',
    };
  }

  /**
   * Evaluates one or more beams and sends a single Low Beam Meter Alert per beam event.
   * Uses an atomic conditional update on `lowMeterNotifiedAt` to prevent duplicates
   * even under concurrent production updates.
   */
  public async evaluateAndNotifyBeams(beamIds: string[]): Promise<void> {
    const uniqueIds = Array.from(new Set(beamIds.filter(Boolean)));
    if (uniqueIds.length === 0 || !this.isBotConfigured()) {
      return;
    }

    const beams = await prisma.beam.findMany({
      where: {
        id: { in: uniqueIds },
        isActive: true,
        status: BeamStatus.LOADED,
        lowMeterNotifiedAt: null,
      },
      include: {
        factory: {
          select: {
            id: true,
            name: true,
            telegramEnabled: true,
            telegramChatId: true,
          },
        },
        fabric: {
          select: {
            name: true,
            code: true,
          },
        },
      },
    });

    for (const beam of beams) {
      if (!beam.factory.telegramEnabled || !beam.factory.telegramChatId?.trim()) {
        continue;
      }

      const remaining = toNum(beam.remainingLengthMeters);
      const threshold = toNum(beam.alertAtMeters, 500);
      if (remaining > threshold) {
        continue;
      }

      const now = new Date();
      // Atomic claim: only one concurrent caller can win this update
      const claimed = await prisma.beam.updateMany({
        where: {
          id: beam.id,
          factoryId: beam.factoryId,
          isActive: true,
          status: BeamStatus.LOADED,
          lowMeterNotifiedAt: null,
        },
        data: {
          lowMeterNotifiedAt: now,
          lowMeterNotifiedRemaining: remaining,
        },
      });

      if (claimed.count === 0) {
        continue;
      }

      const qualityName = beam.fabric
        ? beam.fabric.code
          ? `${beam.fabric.name} (${beam.fabric.code})`
          : beam.fabric.name
        : null;

      const bhidan = await this.estimateMachineBhidan(
        beam.factoryId,
        beam.loadedMachineId,
        beam.loadedMachineNumber,
        remaining,
      );

      const text = this.formatLowBeamMessage({
        factoryName: beam.factory.name,
        beamNumber: beam.beamNumber,
        machineNumber: beam.loadedMachineNumber,
        qualityName,
        remainingMeters: remaining,
        thresholdMeters: threshold,
        averageProduction: bhidan.avgDailyProduction,
        estimatedBhidan: bhidan.estimatedBhidanText,
        sentAt: now,
      });

      try {
        const sent = await this.sendMessage(beam.factory.telegramChatId, text);
        await prisma.telegramAlertLog.create({
          data: {
            factoryId: beam.factoryId,
            beamId: beam.id,
            beamNumber: beam.beamNumber,
            machineNumber: beam.loadedMachineNumber ?? null,
            qualityName,
            remainingMeters: remaining,
            thresholdMeters: threshold,
            averageProduction: bhidan.avgDailyProduction,
            estimatedBhidan: bhidan.estimatedBhidanText,
            telegramMessageId: sent.messageId || null,
            status: 'SENT',
          },
        });
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Unknown Telegram send failure';
        // Roll back notification claim so future updates or manual retry can deliver it
        await prisma.beam
          .update({
            where: { id: beam.id },
            data: {
              lowMeterNotifiedAt: null,
              lowMeterNotifiedRemaining: null,
            },
          })
          .catch(() => {});

        await prisma.telegramAlertLog
          .create({
            data: {
              factoryId: beam.factoryId,
              beamId: beam.id,
              beamNumber: beam.beamNumber,
              machineNumber: beam.loadedMachineNumber ?? null,
              qualityName,
              remainingMeters: remaining,
              thresholdMeters: threshold,
              averageProduction: bhidan.avgDailyProduction,
              estimatedBhidan: bhidan.estimatedBhidanText,
              status: 'FAILED',
              errorMessage: errMsg,
            },
          })
          .catch(() => {});
      }
    }
  }

  public async sendTestNotification(
    factoryId: string,
    overrideChatId?: string,
  ): Promise<{ messageId: string; chatId: string }> {
    const factory = await prisma.factory.findUnique({
      where: { id: factoryId },
      select: { id: true, name: true, telegramChatId: true },
    });
    if (!factory) {
      throw ApiError.notFound('Factory not found.');
    }

    const chatId = (overrideChatId ?? factory.telegramChatId ?? '').trim();
    if (!chatId) {
      throw ApiError.badRequest('Please enter a Telegram Chat ID first.');
    }

    const text = [
      'VASTRON | CONNECTION TEST',
      '',
      `Factory: ${factory.name}`,
      'Status: Connected',
      'Low Beam Alerts and Scheduled Beam Status Reports are active for this chat.',
      '',
      'VASTRON | Textile Management System',
    ].join('\n');

    const res = await this.sendMessage(chatId, text);
    return { messageId: res.messageId, chatId };
  }

  public async getAlertHistory(factoryId: string, limit = 50) {
    const logs = await prisma.telegramAlertLog.findMany({
      where: { factoryId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(100, Math.max(1, limit)),
    });

    return logs.map((l) => ({
      id: l.id,
      factoryId: l.factoryId,
      beamId: l.beamId,
      beamNumber: l.beamNumber,
      machineNumber: l.machineNumber,
      qualityName: l.qualityName,
      remainingMeters: toNum(l.remainingMeters),
      thresholdMeters: toNum(l.thresholdMeters),
      averageProduction:
        l.averageProduction !== null ? toNum(l.averageProduction) : null,
      estimatedBhidan: l.estimatedBhidan ?? null,
      telegramMessageId: l.telegramMessageId,
      status: l.status,
      errorMessage: l.errorMessage,
      createdAt: l.createdAt,
    }));
  }

  public async retryFailedAlert(alertId: string, factoryId: string) {
    const log = await prisma.telegramAlertLog.findFirst({
      where: { id: alertId, factoryId },
    });
    if (!log) {
      throw ApiError.notFound('Alert log not found.');
    }

    await this.evaluateAndNotifyBeams([log.beamId]);
    return this.getAlertHistory(factoryId, 50);
  }

  /**
   * Sends a live Telegram summary of all currently active LOADED beams in this factory
   * whose remaining meters are at or below their Low Meter Threshold, including Bhidan estimation.
   */
  public async sendCurrentLowBeamAlerts(factoryId: string): Promise<{
    beamCount: number;
    sent: boolean;
    messageId?: string;
    message: string;
  }> {
    const factory = await prisma.factory.findUnique({
      where: { id: factoryId },
      select: { id: true, name: true, telegramEnabled: true, telegramChatId: true },
    });
    if (!factory) {
      throw ApiError.notFound('Factory not found.');
    }
    if (!this.isBotConfigured()) {
      throw ApiError.badRequest('Telegram Bot Token is not configured on the server.');
    }
    if (!factory.telegramChatId?.trim()) {
      throw ApiError.badRequest(
        'Telegram Chat ID is not configured for this factory. Ask Super Admin to set it.',
      );
    }

    const loadedBeams = await prisma.beam.findMany({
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

    const lowBeams = loadedBeams.filter(
      (b) => toNum(b.remainingLengthMeters) <= toNum(b.alertAtMeters, 500),
    );

    if (lowBeams.length === 0) {
      return {
        beamCount: 0,
        sent: false,
        message: 'No active loaded beams are currently below their low-meter threshold.',
      };
    }

    const now = new Date();
    const dateStr = formatIstReportDate(now);
    const timeStr = formatIstReportTime(now);

    const beamItems = await Promise.all(
      lowBeams.map(async (b) => {
        const remNum = toNum(b.remainingLengthMeters);
        const threshNum = toNum(b.alertAtMeters, 500);
        const bhidan = await this.estimateMachineBhidan(
          factoryId,
          b.loadedMachineId,
          b.loadedMachineNumber,
          remNum,
        );
        const hoursRemaining =
          bhidan.avgDailyProduction && bhidan.avgDailyProduction > 0
            ? (remNum / bhidan.avgDailyProduction) * 24
            : Number.POSITIVE_INFINITY;
        return { b, remNum, threshNum, bhidan, hoursRemaining };
      }),
    );

    beamItems.sort((a, b) => a.hoursRemaining - b.hoursRemaining || a.remNum - b.remNum);
    const criticalCount = beamItems.filter((item) => item.hoursRemaining < 24).length;

    const beamBlocks = beamItems.map(({ b, remNum, threshNum, bhidan }, idx) => {
      const rem = remNum.toLocaleString('en-IN', { maximumFractionDigits: 2 });
      const thresh = threshNum.toLocaleString('en-IN', { maximumFractionDigits: 2 });
      const quality = b.fabric
        ? b.fabric.code
          ? `${b.fabric.name} (${b.fabric.code})`
          : b.fabric.name
        : null;
      const avgText =
        bhidan.avgDailyProduction && bhidan.avgDailyProduction > 0
          ? `${bhidan.avgDailyProduction.toLocaleString('en-IN', { maximumFractionDigits: 2 })} m/day`
          : 'Estimation Unavailable';

      return [
        `${idx + 1}. Beam No.: ${b.beamNumber}`,
        `   Machine No.: ${b.loadedMachineNumber || '—'}`,
        ...(quality ? [`   Quality: ${quality}`] : []),
        `   Remaining: ${rem} m`,
        `   Threshold: ${thresh} m`,
        `   Average Production: ${avgText}`,
        `   Estimated Bhidan: ${bhidan.estimatedBhidanText}`,
      ].join('\n');
    });

    const lines = [
      'VASTRON | BEAM STATUS REPORT',
      '',
      `Factory: ${factory.name}`,
      `Date: ${dateStr}`,
      `Time: ${timeStr}`,
      '',
      'LOW METER BEAMS',
      '━━━━━━━━━━━━━━━━━━',
      ...beamBlocks,
      '━━━━━━━━━━━━━━━━━━',
      '',
      'SUMMARY',
      `Total Low Meter Beams: ${beamItems.length}`,
      `Critical Beams: ${criticalCount}`,
      '',
      'Please arrange the next beams accordingly.',
      '',
      'VASTRON | Textile Management System',
    ];

    const text = lines.join('\n');

    try {
      const sent = await this.sendMessage(factory.telegramChatId, text);
      await prisma.telegramAlertLog.create({
        data: {
          factoryId,
          beamId: lowBeams[0].id,
          beamNumber:
            lowBeams.length === 1 ? lowBeams[0].beamNumber : `${lowBeams.length} Low Beams`,
          machineNumber:
            lowBeams.length === 1 ? (lowBeams[0].loadedMachineNumber ?? null) : 'MULTI',
          qualityName: lowBeams.length === 1 ? (lowBeams[0].fabric?.name ?? null) : 'Manual Summary',
          remainingMeters: toNum(lowBeams[0].remainingLengthMeters),
          thresholdMeters: toNum(lowBeams[0].alertAtMeters, 500),
          estimatedBhidan: lowBeams.length === 1 ? undefined : 'Summary Report',
          telegramMessageId: sent.messageId || null,
          status: 'SENT',
        },
      });
      return {
        beamCount: lowBeams.length,
        sent: true,
        messageId: sent.messageId,
        message: `Sent current low-beam alert for ${lowBeams.length} beam(s).`,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unknown Telegram error';
      await prisma.telegramAlertLog
        .create({
          data: {
            factoryId,
            beamId: lowBeams[0].id,
            beamNumber:
              lowBeams.length === 1 ? lowBeams[0].beamNumber : `${lowBeams.length} Low Beams`,
            status: 'FAILED',
            errorMessage: errMsg,
            remainingMeters: toNum(lowBeams[0].remainingLengthMeters),
            thresholdMeters: toNum(lowBeams[0].alertAtMeters, 500),
          },
        })
        .catch(() => {});
      throw err;
    }
  }
}

export const telegramService = new TelegramService();
