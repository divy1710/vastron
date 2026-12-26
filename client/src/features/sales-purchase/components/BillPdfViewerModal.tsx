import React, { useEffect, useState } from 'react';
import {
  X,
  FileText,
  Download,
  ExternalLink,
  Edit2,
  Calendar,
  Building2,
  Cloud,
  HardDrive,
} from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { SalesPurchaseService } from '../services/sales-purchase.service';
import type { Invoice } from '../types/sales-purchase.types';
import { formatDateDDMMYY } from '@/utils/dateFormat';

const FONT_SANS = "'Inter', var(--font-body, ui-sans-serif), system-ui, sans-serif";

interface BillPdfViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice | null;
  onEdit?: (invoice: Invoice) => void;
}

export const BillPdfViewerModal: React.FC<BillPdfViewerModalProps> = ({
  isOpen,
  onClose,
  invoice,
  onEdit,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';

  if (!isOpen || !invoice) return null;

  const attachment = invoice.attachments && invoice.attachments.length > 0 ? invoice.attachments[0] : null;
  const fileId = attachment?.storedFileId || attachment?.driveFileId || (attachment as any)?._id || '';
  const isNeonStorage = attachment?.storageProvider === 'neon_s3' || Boolean(attachment?.objectKey);
  const isDriveStorage = !isNeonStorage && (attachment?.isDriveStorage ?? Boolean(fileId && !fileId.startsWith('local_')));
  const isImage = attachment?.mimeType?.startsWith('image/');

  const [presignedViewUrl, setPresignedViewUrl] = useState<string>('');
  const [presignedDownloadUrl, setPresignedDownloadUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    setPresignedViewUrl('');
    setPresignedDownloadUrl('');
    if (!isOpen || !fileId || !isNeonStorage) return;

    SalesPurchaseService.getPresignedFileUrl(fileId, false)
      .then((res) => {
        if (active && res.url) setPresignedViewUrl(res.url);
      })
      .catch(() => {});

    SalesPurchaseService.getPresignedFileUrl(fileId, true)
      .then((res) => {
        if (active && res.url) setPresignedDownloadUrl(res.url);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isOpen, fileId, isNeonStorage]);

  const streamUrl = isNeonStorage
    ? presignedViewUrl || (fileId ? SalesPurchaseService.getFileStreamUrl(fileId) : '')
    : fileId
      ? SalesPurchaseService.getFileStreamUrl(fileId)
      : '';
  const downloadUrl = isNeonStorage
    ? presignedDownloadUrl || (fileId ? SalesPurchaseService.getFileStreamUrl(fileId, true) : '')
    : fileId
      ? SalesPurchaseService.getFileStreamUrl(fileId, true)
      : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150"
      style={{ fontFamily: FONT_SANS }}
    >
      <div
        className={`w-full max-w-5xl h-[92vh] flex flex-col rounded-2xl border shadow-2xl transition-all overflow-hidden ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-[#181310] border-stone-800'
        }`}
      >
        {/* Header Bar */}
        <div
          className={`px-5 py-3 border-b flex flex-wrap items-center justify-between gap-3 ${
            isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-[#251E19] border-stone-800'
          }`}
        >
          {/* Bill Info */}
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-xl shrink-0 ${
                isLight ? 'bg-[#49372B]/10 text-[#49372B]' : 'bg-emerald-500/20 text-emerald-400'
              }`}
            >
              <FileText size={18} />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-100">
                  {invoice.invoiceNumber}
                </span>
                <span
                  className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                    invoice.invoiceType === 'PURCHASE'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {invoice.invoiceType === 'PURCHASE' ? 'Purchase Bill' : 'Sales Bill'}
                </span>
                {isNeonStorage ? (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    title="Stored in Neon Object Storage"
                  >
                    <Cloud size={11} />
                    <span>Neon Storage</span>
                  </span>
                ) : isDriveStorage ? (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    title="Stored in Google Drive"
                  >
                    <Cloud size={11} />
                    <span>Google Drive</span>
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-500"
                    title="Stored in Local Backup"
                  >
                    <HardDrive size={11} />
                    <span>Local Backup</span>
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-stone-400 mt-0.5">
                <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                  <Building2 size={12} />
                  {invoice.partyName}
                </span>
                {invoice.partyGstin && (
                  <span className="font-mono text-[11px]">GSTIN: {invoice.partyGstin}</span>
                )}
                <span className="flex items-center gap-1 text-[11px]">
                  <Calendar size={12} />
                  {formatDateDDMMYY(invoice.invoiceDate)}
                </span>
                {invoice.challanNo && (
                  <span className="font-mono text-[11px]">
                    Challan: {invoice.challanNo}
                    {invoice.challanDate && ` (${formatDateDDMMYY(invoice.challanDate)})`}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="flex items-center gap-2">
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(invoice);
                }}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                  isLight
                    ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                    : 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
                }`}
              >
                <Edit2 size={13} />
                <span>Edit</span>
              </button>
            )}

            {streamUrl && (
              <>
                <a
                  href={streamUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                    isLight
                      ? 'border-[#D8CEC3] bg-white text-[#49372B] hover:bg-[#F2EFEB]'
                      : 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
                  }`}
                  title="Open PDF in new tab"
                >
                  <ExternalLink size={13} />
                  <span>Open Tab</span>
                </a>

                <a
                  href={downloadUrl}
                  download={attachment?.originalName || `${invoice.invoiceNumber}.pdf`}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                    isLight
                      ? 'bg-[#49372B] text-white hover:bg-[#30251F]'
                      : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  }`}
                  title="Download PDF"
                >
                  <Download size={13} />
                  <span>Download</span>
                </a>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className={`p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition-colors ${
                isLight ? 'hover:bg-slate-100' : 'hover:bg-stone-800'
              }`}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Document Viewer Body */}
        <div className="flex-1 bg-stone-900/10 dark:bg-stone-950 p-2 sm:p-4 overflow-hidden flex flex-col items-center justify-center">
          {streamUrl ? (
            isImage ? (
              <div className="w-full h-full overflow-auto flex items-center justify-center p-4">
                <img
                  src={streamUrl}
                  alt={attachment?.originalName || 'Invoice Document'}
                  className="max-h-full max-w-full object-contain rounded-lg shadow-lg border border-stone-700"
                />
              </div>
            ) : (
              <iframe
                src={`${streamUrl}#toolbar=1&navpanes=0`}
                title={`Bill Document - ${invoice.invoiceNumber}`}
                className="w-full h-full rounded-xl border border-[#D8CEC3] dark:border-stone-800 bg-white"
              />
            )
          ) : (
            <div className="text-center p-8 space-y-3">
              <FileText size={40} className="mx-auto text-slate-400" />
              <p className="text-sm font-semibold text-slate-700 dark:text-stone-300">
                No bill PDF document is attached to this invoice record.
              </p>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEdit(invoice);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold ${
                    isLight ? 'bg-[#49372B] text-white' : 'bg-emerald-500 text-slate-950'
                  }`}
                >
                  <Edit2 size={14} />
                  <span>Attach PDF Document</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

