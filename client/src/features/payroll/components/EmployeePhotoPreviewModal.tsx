import React, { useEffect, useState } from 'react';
import { X, User } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { ROLE_DISPLAY_NAMES, EmployeeRole } from '../types/payroll.types';

export interface PreviewEmployeeInfo {
  name: string;
  employeeId?: string;
  employeeCode?: string;
  role?: EmployeeRole | string;
  photoUrl?: string;
  photo?: string;
}

interface EmployeePhotoPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  employee: PreviewEmployeeInfo | null;
}

export const EmployeePhotoPreviewModal: React.FC<EmployeePhotoPreviewModalProps> = ({
  isOpen,
  onClose,
  employee,
}) => {
  const { actualTheme } = useTheme();
  const isLight = actualTheme === 'light';
  const [imgError, setImgError] = useState(false);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) {
      setImgError(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !employee) return null;

  const photoSrc = employee.photoUrl || employee.photo;
  const hasPhoto = Boolean(photoSrc && !imgError);
  const empCode = employee.employeeCode || employee.employeeId || '—';
  const roleDisplay = employee.role
    ? (ROLE_DISPLAY_NAMES as Record<string, string>)[employee.role] || employee.role
    : 'Staff';

  const initials = employee.name
    ? employee.name
        .split(' ')
        .filter(Boolean)
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'EM';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photo preview for ${employee.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className={`relative border rounded-3xl shadow-2xl max-w-md w-full overflow-hidden ${
          isLight
            ? 'bg-white border-[#E6E0D8] text-[#30251F]'
            : 'bg-slate-900 border-slate-800 text-slate-200'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Bar */}
        <div className={`flex items-center justify-between px-5 py-4 border-b ${
          isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
        }`}>
          <div className="flex items-center gap-2">
            <User className={`w-4 h-4 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <h3 className={`font-bold text-sm ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Employee Photo Preview</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo preview"
            className={`p-1 rounded-lg transition-colors ${
              isLight
                ? 'text-[#6B5B52] hover:text-[#30251F] hover:bg-[#FAF8F5]'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Photo Container */}
        <div className={`p-6 flex flex-col items-center justify-center ${
          isLight ? 'bg-[#FAF8F5]' : 'bg-slate-950/40'
        }`}>
          <div className={`relative w-64 h-72 sm:w-72 sm:h-80 rounded-2xl overflow-hidden border-2 shadow-inner flex items-center justify-center ${
            isLight
              ? 'bg-white border-[#D8CEC3]'
              : 'bg-slate-900 border-slate-700/80'
          }`}>
            {hasPhoto ? (
              <img
                src={photoSrc}
                alt={employee.name}
                onError={() => setImgError(true)}
                className={`w-full h-full object-contain ${isLight ? 'bg-white' : 'bg-slate-950'}`}
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-6 text-center">
                <div className={`w-24 h-24 rounded-full flex items-center justify-center text-3xl font-extrabold shadow-lg mb-3 ${
                  isLight
                    ? 'bg-[#FAF8F5] border-2 border-[#D8CEC3] text-[#49372B]'
                    : 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-emerald-500/20'
                }`}>
                  {initials}
                </div>
                <p className={`text-sm font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>No Photo Uploaded</p>
                <p className={`text-xs mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>Default employee avatar is displayed</p>
              </div>
            )}
          </div>
        </div>

        {/* Employee Details Footer */}
        <div className={`px-6 py-4 border-t flex items-center justify-between gap-4 ${
          isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-900/90 border-slate-800'
        }`}>
          <div>
            <h4 className={`font-bold text-base leading-tight ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{employee.name}</h4>
            <div className="flex items-center gap-2 mt-1">
              <span className={`font-mono text-xs font-semibold px-2 py-0.5 rounded border ${
                isLight
                  ? 'bg-white text-[#49372B] border-[#D8CEC3]'
                  : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
              }`}>
                {empCode}
              </span>
              <span className={`text-xs ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>•</span>
              <span className={`text-xs font-semibold ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>{roleDisplay}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 text-xs font-semibold rounded-xl transition-colors shrink-0 border ${
              isLight
                ? 'bg-white hover:bg-[#F5EBE1] text-[#49372B] border-[#D8CEC3]'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
