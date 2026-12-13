import React, { useState, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Edit2,
  Trash2,
  UserX,
  UserCheck,
  Eye,
  Loader2,
  X,
  User,
  Camera,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { PayrollService } from '../services/payroll.service';
import type {
  Employee,
  CreateEmployeeInput,
} from '../types/payroll.types';
import {
  EmployeeRole,
  EmploymentStatus,
  SalaryType,
  ROLE_DISPLAY_NAMES,
  SALARY_TYPE_DISPLAY_NAMES,
} from '../types/payroll.types';
import { EmployeePhotoPreviewModal, type PreviewEmployeeInfo } from '../components/EmployeePhotoPreviewModal';
import { CameraCaptureModal } from '../components/CameraCaptureModal';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';

export const EmployeeListPage: React.FC = () => {
  const { actualTheme } = useTheme();
  const { t } = useLanguage();
  const isLight = actualTheme === 'light';
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ACTIVE');

  // Photo preview modal
  const [previewEmployee, setPreviewEmployee] = useState<PreviewEmployeeInfo | null>(null);

  // Modals state
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showEditModal, setShowEditModal] = useState<boolean>(false);
  const [showDetailsModal, setShowDetailsModal] = useState<boolean>(false);
  const [showDeactivateModal, setShowDeactivateModal] = useState<boolean>(false);
  const [showCameraModal, setShowCameraModal] = useState<boolean>(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);

  // Form states
  const [formData, setFormData] = useState<CreateEmployeeInput>({
    name: '',
    mobileNumber: '',
    emergencyContact: '',
    role: EmployeeRole.KARIGAR,
    joiningDate: new Date().toISOString().slice(0, 10),
    salaryConfig: {
      salaryType: SalaryType.KARIGAR_MACHINE_BASED,
      perMachineRate: 100,
      dailyRate: 500,
    },
    bankDetails: {
      accountNumber: '',
      ifscCode: '',
      bankName: '',
      upiId: '',
    },
    notes: '',
  });

  const [deactivateDate, setDeactivateDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [deactivateNotes, setDeactivateNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type (JPEG, PNG, WebP)
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      toast.error('Unsupported format. Please choose a JPEG, PNG, or WebP photo.');
      return;
    }

    // Validate size (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size exceeds 5MB limit. Please select a smaller file.');
      return;
    }

    try {
      setUploadingPhoto(true);
      const targetEmpId = showEditModal && selectedEmployee ? selectedEmployee._id : undefined;
      const res = await PayrollService.uploadEmployeePhoto(file, targetEmpId);
      setFormData((prev) => ({
        ...prev,
        photo: res.url,
        photoUrl: res.photoUrl || res.url,
        photoPublicId: res.photoPublicId,
      }));
      if (res.employee) {
        setSelectedEmployee(res.employee);
        setEmployees((prev) => prev.map((e) => (e._id === res.employee!._id ? res.employee! : e)));
      }
      toast.success('Photo uploaded successfully');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to upload photo. You can still save the employee form.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCapturedPhoto = async (file: File) => {
    try {
      setUploadingPhoto(true);
      const targetEmpId = showEditModal && selectedEmployee ? selectedEmployee._id : undefined;
      const res = await PayrollService.uploadEmployeePhoto(file, targetEmpId);
      setFormData((prev) => ({
        ...prev,
        photo: res.url,
        photoUrl: res.photoUrl || res.url,
        photoPublicId: res.photoPublicId,
      }));
      if (res.employee) {
        setSelectedEmployee(res.employee);
        setEmployees((prev) => prev.map((e) => (e._id === res.employee!._id ? res.employee! : e)));
      }
      setShowCameraModal(false);
      toast.success('Photo captured and uploaded successfully');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to upload captured photo. You can still save the employee form.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = () => {
    setFormData((prev) => ({ ...prev, photo: '', photoUrl: '', photoPublicId: '' }));
  };

  const loadEmployees = async () => {
    try {
      setLoading(true);
      const res = await PayrollService.getEmployees({
        role: roleFilter ? (roleFilter as EmployeeRole) : undefined,
        employmentStatus: statusFilter ? (statusFilter as EmploymentStatus) : undefined,
        search: search.trim() || undefined,
        limit: 100,
      });
      setEmployees(res.items);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, [roleFilter, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadEmployees();
  };

  // Open Add Modal
  const openAddModal = async () => {
    try {
      const settings = await PayrollService.getSettings();
      setFormData({
        name: '',
        mobileNumber: '',
        emergencyContact: '',
        role: EmployeeRole.KARIGAR,
        joiningDate: new Date().toISOString().slice(0, 10),
        salaryConfig: {
          salaryType: SalaryType.KARIGAR_MACHINE_BASED,
          perMachineRate: settings.defaultKarigarRatePerMachine || 100,
          dailyRate: settings.defaultMasterDailyRate || 500,
        },
        bankDetails: {
          accountNumber: '',
          ifscCode: '',
          bankName: '',
          upiId: '',
        },
        photo: undefined,
        photoUrl: undefined,
        photoPublicId: undefined,
        notes: '',
      });
    } catch (e) {
      // fallback
    }
    setShowAddModal(true);
  };

  // Open Edit Modal
  const openEditModal = (emp: Employee) => {
    setSelectedEmployee(emp);
    setFormData({
      name: emp.name,
      photo: emp.photo || emp.photoUrl || '',
      photoUrl: emp.photoUrl || emp.photo || '',
      photoPublicId: emp.photoPublicId || '',
      mobileNumber: emp.mobileNumber || '',
      emergencyContact: emp.emergencyContact || '',
      role: emp.role,
      joiningDate: emp.joiningDate ? emp.joiningDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
      salaryConfig: {
        salaryType: emp.salaryConfig.salaryType,
        perMachineRate: emp.salaryConfig.perMachineRate ?? 100,
        dailyRate: emp.salaryConfig.dailyRate ?? 500,
      },
      bankDetails: {
        accountNumber: emp.bankDetails?.accountNumber || '',
        ifscCode: emp.bankDetails?.ifscCode || '',
        bankName: emp.bankDetails?.bankName || '',
        upiId: emp.bankDetails?.upiId || '',
      },
      notes: emp.notes || '',
    });
    setShowEditModal(true);
  };

  // Submit Add
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Employee full name is required');
      return;
    }
    try {
      setSubmitting(true);
      await PayrollService.createEmployee(formData);
      toast.success('Employee registered successfully!');
      setShowAddModal(false);
      loadEmployees();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create employee');
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Edit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    try {
      setSubmitting(true);
      await PayrollService.updateEmployee(selectedEmployee._id, formData);
      toast.success('Employee updated successfully');
      setShowEditModal(false);
      loadEmployees();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update employee');
    } finally {
      setSubmitting(false);
    }
  };

  // Open Deactivate
  const openDeactivateModal = (emp: Employee) => {
    setSelectedEmployee(emp);
    const joinDateStr = emp.joiningDate.slice(0, 10);
    const todayStr = new Date().toISOString().slice(0, 10);
    setDeactivateDate(todayStr >= joinDateStr ? todayStr : joinDateStr);
    setDeactivateNotes('');
    setShowDeactivateModal(true);
  };

  // Submit Deactivate
  const handleDeactivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;
    const joinDate = new Date(selectedEmployee.joiningDate);
    const inactDate = new Date(deactivateDate);
    if (inactDate < joinDate) {
      toast.error(`Inactive date cannot be before joining date (${selectedEmployee.joiningDate.slice(0, 10)})`);
      return;
    }
    try {
      setSubmitting(true);
      await PayrollService.deactivateEmployee(selectedEmployee._id, {
        inactiveDate: deactivateDate,
        notes: deactivateNotes,
      });
      toast.success('Employee deactivated successfully');
      setShowDeactivateModal(false);
      loadEmployees();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to deactivate employee');
    } finally {
      setSubmitting(false);
    }
  };

  // Reactivate
  const handleReactivate = async (emp: Employee) => {
    if (!window.confirm(`Reactivate employee ${emp.name} (${emp.employeeId})?`)) return;
    try {
      await PayrollService.reactivateEmployee(emp._id);
      toast.success('Employee reactivated successfully');
      loadEmployees();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to reactivate employee');
    }
  };

  // Delete
  const handleDelete = async (emp: Employee) => {
    if (
      !window.confirm(
        `Are you sure you want to remove employee ${emp.name}? If historical attendance or advances exist, the record will be safely archived.`,
      )
    )
      return;
    try {
      await PayrollService.deleteEmployee(emp._id);
      toast.success('Employee removed successfully');
      loadEmployees();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to delete employee');
    }
  };

  return (
    <div className={`space-y-6 ${isLight ? 'text-[#30251F]' : 'text-slate-100'}`}>
      {/* Page Title & Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className={`text-xl sm:text-2xl font-bold flex items-center gap-2 ${isLight ? 'text-[#30251F]' : 'text-white'}`}>
            <Users className={`w-6 h-6 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
            <span>{t('payroll.title')}</span>
          </h2>
          <p className={`text-xs sm:text-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
            {t('payroll.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 shrink-0 cursor-pointer ${
            isLight
              ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-sm'
              : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-lg shadow-emerald-600/20'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>{t('payroll.addEmployee')}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className={`rounded-2xl p-4 shadow-sm flex flex-col md:flex-row gap-3 border ${
        isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
      }`}>
        <form onSubmit={handleSearchSubmit} className="flex-1 relative">
          <Search className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`} />
          <input
            type="text"
            placeholder={t('common.search') + '...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`w-full pl-10 pr-4 py-2 rounded-xl text-sm border focus:outline-none ${
              isLight
                ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#49372B] focus:ring-1 focus:ring-[#B08D62]'
                : 'bg-slate-950 border-slate-700/80 text-slate-200 placeholder:text-slate-500 focus:border-emerald-500'
            }`}
          />
        </form>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
          <div className="w-full sm:w-auto">
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className={`w-full rounded-xl px-3 py-2 text-sm border focus:outline-none cursor-pointer ${
                isLight
                  ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                  : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
              }`}
            >
              <option value="">{t('common.all')} {t('payroll.role')}</option>
              {Object.entries(ROLE_DISPLAY_NAMES).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-auto">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`w-full rounded-xl px-3 py-2 text-sm border focus:outline-none cursor-pointer ${
                isLight
                  ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                  : 'bg-slate-950 border-slate-700/80 text-slate-200 focus:border-emerald-500'
              }`}
            >
              <option value="">{t('common.all')} {t('common.status')}</option>
              <option value="ACTIVE">{t('common.active')}</option>
              <option value="INACTIVE">{t('common.inactive')}</option>
            </select>
          </div>

          <button
            type="button"
            onClick={loadEmployees}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors shrink-0 cursor-pointer border ${
              isLight
                ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B] font-semibold'
                : 'bg-slate-800 hover:bg-slate-700 border-transparent text-slate-200'
            }`}
          >
            {t('common.filter')}
          </button>
        </div>
      </div>

      {/* Employees Table / Cards */}
      {loading ? (
        <div className={`flex flex-col items-center justify-center py-20 border rounded-2xl ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Loader2 className={`w-8 h-8 animate-spin mb-3 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
          <p className={`text-sm ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Loading employees...</p>
        </div>
      ) : employees.length === 0 ? (
        <div className={`flex flex-col items-center justify-center py-16 border rounded-2xl text-center px-4 ${
          isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900/50 border-slate-800'
        }`}>
          <Users className={`w-12 h-12 mb-3 ${isLight ? 'text-[#8A786E]' : 'text-slate-600'}`} />
          <h3 className={`text-base font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>No employees found</h3>
          <p className={`text-xs max-w-sm mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-500'}`}>
            {search || roleFilter || statusFilter
              ? 'Try adjusting your search criteria or clearing filters.'
              : 'Start by clicking "Register Employee" to add your first worker.'}
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Employee Cards (Visible only on mobile screens < md) */}
          <div className="md:hidden space-y-3">
            {employees.map((emp) => (
              <div
                key={emp._id}
                className={`rounded-2xl p-4 space-y-3 shadow-sm transition-colors border ${
                  isLight
                    ? 'bg-white border-[#E6E0D8] hover:border-[#D8CEC3]'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                }`}
              >
                {/* Header: Photo, Name, ID, Status */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPreviewEmployee({
                          name: emp.name,
                          employeeId: emp.employeeId,
                          role: emp.role,
                          photoUrl: emp.photoUrl || emp.photo,
                        });
                      }}
                      className={`w-11 h-11 rounded-full overflow-hidden flex items-center justify-center font-bold text-sm shrink-0 transition-all cursor-pointer border ${
                        isLight
                          ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B] hover:ring-2 hover:ring-[#B08D62]'
                          : 'bg-slate-800 border-slate-700 text-emerald-400 hover:ring-2 hover:ring-emerald-400/80'
                      }`}
                      aria-label={`Preview photo of ${emp.name}`}
                    >
                      {emp.photo || emp.photoUrl ? (
                        <img
                          src={emp.photo || emp.photoUrl}
                          alt={emp.name}
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        emp.name.slice(0, 2).toUpperCase()
                      )}
                    </button>
                    <div className="min-w-0">
                      <div className={`font-semibold truncate text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{emp.name}</div>
                      <div className={`text-xs font-mono font-bold ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>{emp.employeeId}</div>
                    </div>
                  </div>

                  {/* Status Badge */}
                  <div className="shrink-0">
                    {emp.employmentStatus === EmploymentStatus.ACTIVE ? (
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                        isLight
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${isLight ? 'bg-emerald-600' : 'bg-emerald-400 animate-pulse'}`} />
                        Active
                      </span>
                    ) : (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                        isLight
                          ? 'bg-neutral-100 text-[#6B5B52] border-neutral-300'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}>
                        Inactive
                      </span>
                    )}
                  </div>
                </div>

                {/* Role & Salary Scheme */}
                <div className={`grid grid-cols-2 gap-2 p-2.5 rounded-xl border text-xs ${
                  isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800/60'
                }`}>
                  <div>
                    <span className={`block text-[10px] uppercase font-semibold tracking-wider ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Role</span>
                    <span className={`inline-block mt-0.5 font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                      {ROLE_DISPLAY_NAMES[emp.role] || emp.role}
                    </span>
                  </div>
                  <div>
                    <span className={`block text-[10px] uppercase font-semibold tracking-wider ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Salary Scheme</span>
                    {emp.salaryConfig.salaryType === SalaryType.KARIGAR_MACHINE_BASED ? (
                      <div className="mt-0.5">
                        <span className={`font-semibold ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`}>Machine Based</span>
                        <div className={isLight ? 'text-[#6B5B52] text-[11px]' : 'text-slate-400 text-[11px]'}>₹{emp.salaryConfig.perMachineRate || 0} / machine</div>
                      </div>
                    ) : (
                      <div className="mt-0.5">
                        <span className={`font-semibold ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>Daily Fixed</span>
                        <div className={isLight ? 'text-[#6B5B52] text-[11px]' : 'text-slate-400 text-[11px]'}>₹{emp.salaryConfig.dailyRate || 0} / day</div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Contact & Joining Details */}
                <div className={`grid grid-cols-2 gap-2 text-xs px-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  <div>
                    <span className={`block text-[10px] ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Mobile</span>
                    <span className={`font-mono text-[11px] font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>{emp.mobileNumber || '—'}</span>
                    {emp.emergencyContact && (
                      <span className={`block text-[10px] ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Alt: {emp.emergencyContact}</span>
                    )}
                  </div>
                  <div>
                    <span className={`block text-[10px] ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Joined</span>
                    <span className={`text-[11px] ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                      {emp.joiningDate ? emp.joiningDate.slice(0, 10) : '—'}
                    </span>
                    {emp.employmentStatus === EmploymentStatus.INACTIVE && emp.inactiveDate && (
                      <span className={`block text-[10px] font-semibold ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>Left: {emp.inactiveDate.slice(0, 10)}</span>
                    )}
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className={`pt-2 border-t flex items-center justify-between gap-2 ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800/80'}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEmployee(emp);
                      setShowDetailsModal(true);
                    }}
                    className={`flex-1 py-1.5 px-3 rounded-xl transition-colors text-xs font-semibold flex items-center justify-center gap-1.5 border ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#49372B] hover:bg-[#FAF8F5]'
                        : 'bg-slate-800 border-transparent hover:bg-slate-700 text-slate-200 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditModal(emp)}
                    className={`py-1.5 px-3 rounded-xl transition-colors text-xs font-semibold flex items-center gap-1.5 border ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#92714F] hover:bg-[#FAF8F5]'
                        : 'bg-slate-800 border-transparent hover:bg-slate-700 text-slate-200 hover:text-white'
                    }`}
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    Edit
                  </button>

                  {emp.employmentStatus === EmploymentStatus.ACTIVE ? (
                    <button
                      type="button"
                      onClick={() => openDeactivateModal(emp)}
                      className={`p-2 rounded-xl transition-colors border ${
                        isLight
                          ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                          : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 hover:text-amber-300 border-transparent'
                      }`}
                      title="Deactivate / Mark Inactive"
                    >
                      <UserX className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleReactivate(emp)}
                      className={`p-2 rounded-xl transition-colors border ${
                        isLight
                          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                          : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 border-transparent'
                      }`}
                      title="Reactivate Employee"
                    >
                      <UserCheck className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDelete(emp)}
                    className={`p-2 rounded-xl transition-colors border ${
                      isLight
                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300'
                        : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 border-transparent'
                    }`}
                    title="Remove Employee"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Employees Table (Visible on md and above) */}
          <div className={`hidden md:block rounded-2xl overflow-hidden shadow-sm border ${
            isLight ? 'bg-white border-[#E6E0D8]' : 'bg-slate-900 border-slate-800'
          }`}>
            <div className="overflow-x-auto">
              <table className={`w-full text-left text-sm ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                <thead className={`text-xs uppercase tracking-wider border-b ${
                  isLight
                    ? 'bg-[#FAF8F5] text-[#92714F] border-[#E6E0D8]'
                    : 'bg-slate-950/80 text-slate-400 border-slate-800'
                }`}>
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">Employee</th>
                    <th className="py-3.5 px-4 font-semibold">Role</th>
                    <th className="py-3.5 px-4 font-semibold">Salary Scheme</th>
                    <th className="py-3.5 px-4 font-semibold">Contact</th>
                    <th className="py-3.5 px-4 font-semibold">Joined / Inactive</th>
                    <th className="py-3.5 px-4 font-semibold">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isLight ? 'divide-[#E6E0D8]' : 'divide-slate-800/60'}`}>
                  {employees.map((emp) => (
                    <tr key={emp._id} className={`transition-colors ${isLight ? 'hover:bg-[#FAF8F5]/80' : 'hover:bg-slate-800/30'}`}>
                      {/* Employee Name & ID */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewEmployee({
                                name: emp.name,
                                employeeId: emp.employeeId,
                                role: emp.role,
                                photoUrl: emp.photoUrl || emp.photo,
                              });
                            }}
                            className={`w-9 h-9 rounded-full overflow-hidden flex items-center justify-center font-bold text-xs shrink-0 transition-all cursor-pointer border ${
                              isLight
                                ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B] hover:ring-2 hover:ring-[#B08D62]'
                                : 'bg-slate-800 border-slate-700 text-emerald-400 hover:ring-2 hover:ring-emerald-400/80 hover:scale-105'
                            }`}
                            aria-label={`Preview photo of ${emp.name}`}
                            title="Click to view photo preview"
                          >
                            {emp.photo || emp.photoUrl ? (
                              <img
                                src={emp.photo || emp.photoUrl}
                                alt={emp.name}
                                onError={(e) => {
                                  (e.currentTarget as HTMLElement).style.display = 'none';
                                }}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              emp.name.slice(0, 2).toUpperCase()
                            )}
                          </button>
                          <div>
                            <div className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{emp.name}</div>
                            <div className={`text-xs font-mono font-bold ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>{emp.employeeId}</div>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                          isLight
                            ? 'bg-[#FAF8F5] text-[#49372B] border-[#D8CEC3]'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}>
                          {ROLE_DISPLAY_NAMES[emp.role] || emp.role}
                        </span>
                      </td>

                      {/* Salary Scheme */}
                      <td className="py-3.5 px-4">
                        {emp.salaryConfig.salaryType === SalaryType.KARIGAR_MACHINE_BASED ? (
                          <div className="text-xs">
                            <span className={`font-semibold ${isLight ? 'text-[#49372B]' : 'text-indigo-400'}`}>Machine Based</span>
                            <div className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>₹{emp.salaryConfig.perMachineRate || 0} / machine</div>
                          </div>
                        ) : (
                          <div className="text-xs">
                            <span className={`font-semibold ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>Daily Fixed</span>
                            <div className={isLight ? 'text-[#6B5B52]' : 'text-slate-400'}>₹{emp.salaryConfig.dailyRate || 0} / day</div>
                          </div>
                        )}
                      </td>

                      {/* Contact */}
                      <td className={`py-3.5 px-4 text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        <div className={isLight ? 'text-[#30251F] font-mono' : ''}>{emp.mobileNumber || '—'}</div>
                        {emp.emergencyContact && (
                          <div className={`text-[11px] ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>Alt: {emp.emergencyContact}</div>
                        )}
                      </td>

                      {/* Joining / Inactive Date */}
                      <td className={`py-3.5 px-4 text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                        <div>{emp.joiningDate ? emp.joiningDate.slice(0, 10) : '—'}</div>
                        {emp.employmentStatus === EmploymentStatus.INACTIVE && emp.inactiveDate && (
                          <div className={`text-[11px] font-semibold ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>Left: {emp.inactiveDate.slice(0, 10)}</div>
                        )}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4">
                        {emp.employmentStatus === EmploymentStatus.ACTIVE ? (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            isLight
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${isLight ? 'bg-emerald-600' : 'bg-emerald-400 animate-pulse'}`} />
                            Active
                          </span>
                        ) : (
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            isLight
                              ? 'bg-neutral-100 text-[#6B5B52] border-neutral-300'
                              : 'bg-slate-800 text-slate-400 border-slate-700'
                          }`}>
                            Inactive
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEmployee(emp);
                              setShowDetailsModal(true);
                            }}
                            className={`p-1.5 rounded-lg transition-colors border ${
                              isLight
                                ? 'bg-white border-[#D8CEC3] text-[#49372B] hover:bg-[#FAF8F5]'
                                : 'bg-slate-800 border-transparent hover:bg-slate-700 text-slate-300 hover:text-white'
                            }`}
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            className={`p-1.5 rounded-lg transition-colors border ${
                              isLight
                                ? 'bg-white border-[#D8CEC3] text-[#92714F] hover:bg-[#FAF8F5]'
                                : 'bg-slate-800 border-transparent hover:bg-slate-700 text-slate-300 hover:text-white'
                            }`}
                            title="Edit Employee"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          {emp.employmentStatus === EmploymentStatus.ACTIVE ? (
                            <button
                              type="button"
                              onClick={() => openDeactivateModal(emp)}
                              className={`p-1.5 rounded-lg transition-colors border ${
                                isLight
                                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                                  : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 hover:text-amber-300 border-transparent'
                              }`}
                              title="Deactivate / Mark Inactive"
                            >
                              <UserX className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleReactivate(emp)}
                              className={`p-1.5 rounded-lg transition-colors border ${
                                isLight
                                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 border-transparent'
                              }`}
                              title="Reactivate Employee"
                            >
                              <UserCheck className="w-4 h-4" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleDelete(emp)}
                            className={`p-1.5 rounded-lg transition-colors border ${
                              isLight
                                ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300'
                                : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 hover:text-rose-300 border-transparent'
                            }`}
                            title="Remove Employee"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ── ADD / REGISTER EMPLOYEE MODAL ────────────────────────────────────── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
          <div className={`rounded-2xl w-full max-w-xl p-6 shadow-2xl relative my-8 border ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <div className={`flex items-center justify-between pb-4 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-xl border ${
                  isLight ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                }`}>
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`font-bold text-lg ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Register New Employee</h3>
                  <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>ID will be auto-generated in format EMP-001</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className={`p-1 cursor-pointer ${isLight ? 'text-[#8A786E] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4 mt-4">
              {/* Photo Upload Field */}
              <div className={`flex items-center gap-4 p-3.5 rounded-xl border ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/80 border-slate-800'
              }`}>
                <div className={`relative w-16 h-16 rounded-full overflow-hidden border-2 flex items-center justify-center shrink-0 shadow-sm ${
                  isLight ? 'bg-white border-[#D8CEC3]' : 'bg-slate-800 border-slate-700'
                }`}>
                  {formData.photo || formData.photoUrl ? (
                    <img
                      src={formData.photo || formData.photoUrl}
                      alt="Employee Profile Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className={`w-8 h-8 ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`} />
                  )}
                  {uploadingPhoto && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                      <Loader2 className={`w-5 h-5 animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <label className={`block text-xs font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                    Employee Profile Photo <span className={`font-normal ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>(Optional)</span>
                  </label>
                  <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    Upload from device or click live with camera (JPEG, PNG, WebP up to 5MB).
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <label className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                      isLight
                        ? 'bg-white hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                        : 'bg-slate-800 hover:bg-slate-700 border-transparent text-slate-200'
                    }`}>
                      <Upload className={`w-3.5 h-3.5 ${isLight ? 'text-[#92714F]' : 'text-blue-400'}`} />
                      <span>{formData.photo || formData.photoUrl ? 'Upload New' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => setShowCameraModal(true)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                        isLight
                          ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                          : 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/30 text-emerald-300'
                      }`}
                    >
                      <Camera className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                      <span>{formData.photo || formData.photoUrl ? 'Click New' : 'Click Photo'}</span>
                    </button>

                    {(formData.photo || formData.photoUrl) && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                          isLight
                            ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300'
                            : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-transparent'
                        }`}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  Full Name <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Patel"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none ${
                    isLight
                      ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Mobile Number</label>
                  <input
                    type="tel"
                    placeholder="10-digit number"
                    value={formData.mobileNumber}
                    onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                    }`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Emergency Contact</label>
                  <input
                    type="tel"
                    placeholder="Alternate contact"
                    value={formData.emergencyContact}
                    onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                    Role <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => {
                      const newRole = e.target.value as EmployeeRole;
                      const isKarigar = newRole === EmployeeRole.KARIGAR;
                      setFormData({
                        ...formData,
                        role: newRole,
                        salaryConfig: {
                          ...formData.salaryConfig,
                          salaryType: isKarigar ? SalaryType.KARIGAR_MACHINE_BASED : SalaryType.DAILY_FIXED,
                          ...(isKarigar ? { perMachineRate: 100 } : {}),
                        },
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none cursor-pointer ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                    }`}
                  >
                    {Object.entries(ROLE_DISPLAY_NAMES).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                    Joining Date <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.joiningDate}
                    onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none cursor-pointer ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                    }`}
                  />
                </div>
              </div>

              {/* Salary Configuration Section */}
              <div className={`p-4 rounded-xl border space-y-3 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/70 border-slate-800'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold uppercase tracking-wider ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>
                    Salary Configuration
                  </span>
                  <span className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    {SALARY_TYPE_DISPLAY_NAMES[formData.salaryConfig.salaryType]}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block text-xs mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Salary Type</label>
                    <select
                      value={formData.salaryConfig.salaryType}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          salaryConfig: {
                            ...formData.salaryConfig,
                            salaryType: e.target.value as SalaryType,
                          },
                        })
                      }
                      className={`w-full px-3 py-2 rounded-lg text-xs border focus:outline-none cursor-pointer ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                          : 'bg-slate-900 border-slate-700 text-slate-200 focus:border-emerald-500'
                      }`}
                    >
                      <option value={SalaryType.KARIGAR_MACHINE_BASED}>Karigar Machine-Based</option>
                      <option value={SalaryType.DAILY_FIXED}>Daily Fixed Rate</option>
                    </select>
                  </div>

                  {formData.salaryConfig.salaryType === SalaryType.KARIGAR_MACHINE_BASED ? (
                    <div>
                      <label className={`block text-xs mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Per Machine Rate (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={formData.salaryConfig.perMachineRate ?? 100}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            salaryConfig: {
                              ...formData.salaryConfig,
                              perMachineRate: parseFloat(e.target.value) || 0,
                            },
                          })
                        }
                        className={`w-full px-3 py-2 rounded-lg text-xs border focus:outline-none ${
                          isLight
                            ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                            : 'bg-slate-900 border-slate-700 text-slate-200 focus:border-emerald-500'
                        }`}
                      />
                    </div>
                  ) : (
                    <div>
                      <label className={`block text-xs mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Daily Fixed Rate (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={formData.salaryConfig.dailyRate ?? 500}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            salaryConfig: {
                              ...formData.salaryConfig,
                              dailyRate: parseFloat(e.target.value) || 0,
                            },
                          })
                        }
                        className={`w-full px-3 py-2 rounded-lg text-xs border focus:outline-none ${
                          isLight
                            ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                            : 'bg-slate-900 border-slate-700 text-slate-200 focus:border-emerald-500'
                        }`}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Bank Details & UPI */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Bank Account Number</label>
                  <input
                    type="text"
                    placeholder="Optional"
                    value={formData.bankDetails?.accountNumber || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        bankDetails: { ...formData.bankDetails, accountNumber: e.target.value },
                      })
                    }
                    className={`w-full px-3 py-2 rounded-xl text-xs border focus:outline-none ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E]'
                        : 'bg-slate-950 border-slate-700 text-slate-200'
                    }`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>IFSC Code</label>
                  <input
                    type="text"
                    placeholder="Optional"
                    value={formData.bankDetails?.ifscCode || ''}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        bankDetails: { ...formData.bankDetails, ifscCode: e.target.value },
                      })
                    }
                    className={`w-full px-3 py-2 rounded-xl text-xs border focus:outline-none ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E]'
                        : 'bg-slate-950 border-slate-700 text-slate-200'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Notes / Remarks</label>
                <textarea
                  rows={2}
                  placeholder="Optional notes or address"
                  value={formData.notes || ''}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className={`w-full px-3 py-2 rounded-xl text-xs border focus:outline-none ${
                    isLight
                      ? 'bg-white border-[#D8CEC3] text-[#30251F] placeholder:text-[#8A786E]'
                      : 'bg-slate-950 border-slate-700 text-slate-200'
                  }`}
                />
              </div>

              <div className={`flex items-center justify-end gap-3 pt-3 border-t ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors border cursor-pointer ${
                    isLight
                      ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                      : 'bg-slate-800 hover:bg-slate-700 border-transparent text-slate-300'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-sm'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Register Employee</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── EDIT EMPLOYEE MODAL ──────────────────────────────────────────────── */}
      {showEditModal && selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs overflow-y-auto">
          <div className={`rounded-2xl w-full max-w-xl p-6 shadow-2xl relative my-8 border ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <div className={`flex items-center justify-between pb-4 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
              <div>
                <h3 className={`font-bold text-lg ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Edit Employee</h3>
                <p className={`text-xs font-mono font-bold ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>{selectedEmployee.employeeId}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className={`p-1 cursor-pointer ${isLight ? 'text-[#8A786E] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 mt-4">
              {/* Photo Upload Field */}
              <div className={`flex items-center gap-4 p-3.5 rounded-xl border ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/80 border-slate-800'
              }`}>
                <div className={`relative w-16 h-16 rounded-full overflow-hidden border-2 flex items-center justify-center shrink-0 shadow-sm ${
                  isLight ? 'bg-white border-[#D8CEC3]' : 'bg-slate-800 border-slate-700'
                }`}>
                  {formData.photo || formData.photoUrl ? (
                    <img
                      src={formData.photo || formData.photoUrl}
                      alt="Employee Profile Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className={`w-8 h-8 ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`} />
                  )}
                  {uploadingPhoto && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                      <Loader2 className={`w-5 h-5 animate-spin ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <label className={`block text-xs font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                    Employee Profile Photo <span className={`font-normal ${isLight ? 'text-[#8A786E]' : 'text-slate-500'}`}>(Optional)</span>
                  </label>
                  <p className={`text-[11px] ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                    Upload from device or click live with camera (JPEG, PNG, WebP up to 5MB).
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <label className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                      isLight
                        ? 'bg-white hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                        : 'bg-slate-800 hover:bg-slate-700 border-transparent text-slate-200'
                    }`}>
                      <Upload className={`w-3.5 h-3.5 ${isLight ? 'text-[#92714F]' : 'text-blue-400'}`} />
                      <span>{formData.photo || formData.photoUrl ? 'Upload New' : 'Upload Photo'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => setShowCameraModal(true)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                        isLight
                          ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                          : 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/30 text-emerald-300'
                      }`}
                    >
                      <Camera className={`w-3.5 h-3.5 ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`} />
                      <span>{formData.photo || formData.photoUrl ? 'Click New' : 'Click Photo'}</span>
                    </button>

                    {(formData.photo || formData.photoUrl) && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                          isLight
                            ? 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-300'
                            : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border-transparent'
                        }`}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  Full Name <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none ${
                    isLight
                      ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Mobile Number</label>
                  <input
                    type="tel"
                    value={formData.mobileNumber}
                    onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                    }`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Emergency Contact</label>
                  <input
                    type="tel"
                    value={formData.emergencyContact}
                    onChange={(e) => setFormData({ ...formData, emergencyContact: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Role</label>
                  <select
                    value={formData.role}
                    onChange={(e) => {
                      const newRole = e.target.value as EmployeeRole;
                      const isKarigar = newRole === EmployeeRole.KARIGAR;
                      setFormData({
                        ...formData,
                        role: newRole,
                        salaryConfig: {
                          ...formData.salaryConfig,
                          salaryType: isKarigar ? SalaryType.KARIGAR_MACHINE_BASED : SalaryType.DAILY_FIXED,
                          ...(isKarigar ? { perMachineRate: 100 } : {}),
                        },
                      });
                    }}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none cursor-pointer ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                    }`}
                  >
                    {Object.entries(ROLE_DISPLAY_NAMES).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Joining Date</label>
                  <input
                    type="date"
                    required
                    value={formData.joiningDate}
                    onChange={(e) => setFormData({ ...formData, joiningDate: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none cursor-pointer ${
                      isLight
                        ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                        : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-emerald-500'
                    }`}
                  />
                </div>
              </div>

              {/* Salary Configuration */}
              <div className={`p-4 rounded-xl border space-y-3 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/70 border-slate-800'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-semibold uppercase tracking-wider ${isLight ? 'text-[#49372B]' : 'text-emerald-400'}`}>
                    Salary Configuration
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={`block text-xs mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Salary Type</label>
                    <select
                      value={formData.salaryConfig.salaryType}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          salaryConfig: {
                            ...formData.salaryConfig,
                            salaryType: e.target.value as SalaryType,
                          },
                        })
                      }
                      className={`w-full px-3 py-2 rounded-lg text-xs border focus:outline-none cursor-pointer ${
                        isLight
                          ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                          : 'bg-slate-900 border-slate-700 text-slate-200'
                      }`}
                    >
                      <option value={SalaryType.KARIGAR_MACHINE_BASED}>Karigar Machine-Based</option>
                      <option value={SalaryType.DAILY_FIXED}>Daily Fixed Rate</option>
                    </select>
                  </div>

                  {formData.salaryConfig.salaryType === SalaryType.KARIGAR_MACHINE_BASED ? (
                    <div>
                      <label className={`block text-xs mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Per Machine Rate (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={formData.salaryConfig.perMachineRate ?? 100}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            salaryConfig: {
                              ...formData.salaryConfig,
                              perMachineRate: parseFloat(e.target.value) || 0,
                            },
                          })
                        }
                        className={`w-full px-3 py-2 rounded-lg text-xs border focus:outline-none ${
                          isLight
                            ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                            : 'bg-slate-900 border-slate-700 text-slate-200'
                        }`}
                      />
                    </div>
                  ) : (
                    <div>
                      <label className={`block text-xs mb-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>Daily Fixed Rate (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={formData.salaryConfig.dailyRate ?? 500}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            salaryConfig: {
                              ...formData.salaryConfig,
                              dailyRate: parseFloat(e.target.value) || 0,
                            },
                          })
                        }
                        className={`w-full px-3 py-2 rounded-lg text-xs border focus:outline-none ${
                          isLight
                            ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                            : 'bg-slate-900 border-slate-700 text-slate-200'
                        }`}
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className={`flex items-center justify-end gap-3 pt-3 border-t ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors border cursor-pointer ${
                    isLight
                      ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                      : 'bg-slate-800 hover:bg-slate-700 border-transparent text-slate-300'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer ${
                    isLight
                      ? 'bg-[#49372B] hover:bg-[#30251F] text-white shadow-sm'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── DEACTIVATE MODAL ─────────────────────────────────────────────────── */}
      {showDeactivateModal && selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className={`rounded-2xl w-full max-w-md p-6 shadow-2xl relative border ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <div className={`flex items-center gap-3 pb-3 border-b ${isLight ? 'border-[#E6E0D8] text-amber-800' : 'border-slate-800 text-amber-400'}`}>
              <UserX className="w-6 h-6" />
              <div>
                <h3 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>Deactivate Employee</h3>
                <p className={`text-xs ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  {selectedEmployee.name} ({selectedEmployee.employeeId})
                </p>
              </div>
            </div>

            <form onSubmit={handleDeactivateSubmit} className="space-y-4 mt-4">
              <div className={`p-3 rounded-xl text-xs leading-relaxed border ${
                isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-amber-500/10 border-amber-500/20 text-amber-300'
              }`}>
                Deactivated employees will no longer appear on daily attendance sheets from this date forward.
                Historical records remain safely preserved.
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>
                  Effective Inactive Date <span className="text-rose-600">*</span>
                </label>
                <input
                  type="date"
                  required
                  min={selectedEmployee.joiningDate.slice(0, 10)}
                  value={deactivateDate}
                  onChange={(e) => setDeactivateDate(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none cursor-pointer ${
                    isLight
                      ? 'bg-white border-[#D8CEC3] text-[#30251F] focus:border-[#49372B]'
                      : 'bg-slate-950 border-slate-700 text-slate-200 focus:border-amber-500'
                  }`}
                />
                <p className={`text-[11px] mt-1 ${isLight ? 'text-[#6B5B52]' : 'text-slate-400'}`}>
                  Joined on: {selectedEmployee.joiningDate.slice(0, 10)} (inactive date must be on or after joining date)
                </p>
              </div>

              <div>
                <label className={`block text-xs font-medium mb-1 ${isLight ? 'text-[#30251F]' : 'text-slate-300'}`}>Reason / Notes</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Resigned, left for village, etc."
                  value={deactivateNotes}
                  onChange={(e) => setDeactivateNotes(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl text-xs border focus:outline-none ${
                    isLight
                      ? 'bg-white border-[#D8CEC3] text-[#30251F]'
                      : 'bg-slate-950 border-slate-700 text-slate-200'
                  }`}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeactivateModal(false)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors border cursor-pointer ${
                    isLight
                      ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                      : 'bg-slate-800 hover:bg-slate-700 border-transparent text-slate-300'
                  }`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer border ${
                    isLight
                      ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-700'
                      : 'bg-amber-600 hover:bg-amber-500 text-white border-transparent'
                  }`}
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Confirm Deactivate</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── DETAILS MODAL ───────────────────────────────────────────────────── */}
      {showDetailsModal && selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className={`rounded-2xl w-full max-w-lg p-6 shadow-2xl relative border ${
            isLight ? 'bg-white border-[#E6E0D8] text-[#30251F]' : 'bg-slate-900 border-slate-800 text-white'
          }`}>
            <div className={`flex items-center justify-between pb-3 border-b ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-full border-2 overflow-hidden flex items-center justify-center font-bold shrink-0 ${
                  isLight
                    ? 'bg-[#FAF8F5] border-[#D8CEC3] text-[#49372B]'
                    : 'bg-slate-800 border-emerald-500/30 text-emerald-400'
                }`}>
                  {selectedEmployee.photo || selectedEmployee.photoUrl ? (
                    <img
                      src={selectedEmployee.photo || selectedEmployee.photoUrl}
                      alt={selectedEmployee.name}
                      onError={(e) => {
                        (e.currentTarget as HTMLElement).style.display = 'none';
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    selectedEmployee.name.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div>
                  <h3 className={`font-bold text-base ${isLight ? 'text-[#30251F]' : 'text-white'}`}>{selectedEmployee.name}</h3>
                  <p className={`text-xs font-mono font-bold ${isLight ? 'text-[#92714F]' : 'text-emerald-400'}`}>{selectedEmployee.employeeId}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className={`p-1 cursor-pointer ${isLight ? 'text-[#8A786E] hover:text-[#30251F]' : 'text-slate-400 hover:text-white'}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 mt-4 text-xs">
              <div className={`grid grid-cols-2 gap-3 p-3 rounded-xl border ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
              }`}>
                <div>
                  <span className={`block mb-0.5 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Role</span>
                  <span className={`font-semibold ${isLight ? 'text-[#30251F]' : 'text-slate-200'}`}>
                    {ROLE_DISPLAY_NAMES[selectedEmployee.role] || selectedEmployee.role}
                  </span>
                </div>
                <div>
                  <span className={`block mb-0.5 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Employment Status</span>
                  <span
                    className={`font-semibold ${
                      selectedEmployee.employmentStatus === EmploymentStatus.ACTIVE
                        ? isLight ? 'text-emerald-800' : 'text-emerald-400'
                        : isLight ? 'text-[#6B5B52]' : 'text-slate-400'
                    }`}
                  >
                    {selectedEmployee.employmentStatus}
                  </span>
                </div>
                <div>
                  <span className={`block mb-0.5 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Joining Date</span>
                  <span className={isLight ? 'text-[#30251F] font-semibold' : 'text-slate-200'}>{selectedEmployee.joiningDate.slice(0, 10)}</span>
                </div>
                {selectedEmployee.inactiveDate && (
                  <div>
                    <span className={`block mb-0.5 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Inactive Date</span>
                    <span className={`font-semibold ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>{selectedEmployee.inactiveDate.slice(0, 10)}</span>
                  </div>
                )}
              </div>

              <div className={`p-3 rounded-xl border space-y-1.5 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
              }`}>
                <span className={`font-bold block uppercase tracking-wider text-[11px] ${
                  isLight ? 'text-[#49372B]' : 'text-emerald-400'
                }`}>
                  Salary Arrangement
                </span>
                <p className={isLight ? 'text-[#30251F]' : 'text-slate-300'}>
                  Type: {SALARY_TYPE_DISPLAY_NAMES[selectedEmployee.salaryConfig.salaryType]}
                </p>
                <p className={`font-mono font-semibold ${isLight ? 'text-[#92714F]' : 'text-slate-300'}`}>
                  {selectedEmployee.salaryConfig.salaryType === SalaryType.KARIGAR_MACHINE_BASED
                    ? `Rate: ₹${selectedEmployee.salaryConfig.perMachineRate || 0} / machine`
                    : `Rate: ₹${selectedEmployee.salaryConfig.dailyRate || 0} / day`}
                </p>
              </div>

              <div className={`p-3 rounded-xl border space-y-1.5 ${
                isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
              }`}>
                <span className={`font-bold block uppercase tracking-wider text-[11px] ${
                  isLight ? 'text-[#8A786E]' : 'text-slate-400'
                }`}>
                  Contact & Banking
                </span>
                <p className={isLight ? 'text-[#30251F]' : 'text-slate-300'}>Mobile: {selectedEmployee.mobileNumber || 'Not provided'}</p>
                <p className={isLight ? 'text-[#30251F]' : 'text-slate-300'}>Alt Contact: {selectedEmployee.emergencyContact || 'Not provided'}</p>
                <p className={isLight ? 'text-[#30251F]' : 'text-slate-300'}>
                  Account: {selectedEmployee.bankDetails?.accountNumber || '—'} (
                  {selectedEmployee.bankDetails?.ifscCode || '—'})
                </p>
                {selectedEmployee.bankDetails?.upiId && (
                  <p className={isLight ? 'text-[#30251F]' : 'text-slate-300'}>UPI: {selectedEmployee.bankDetails.upiId}</p>
                )}
              </div>

              {selectedEmployee.notes && (
                <div className={`p-3 rounded-xl border ${
                  isLight ? 'bg-[#FAF8F5] border-[#E6E0D8]' : 'bg-slate-950/60 border-slate-800'
                }`}>
                  <span className={`block mb-1 ${isLight ? 'text-[#8A786E]' : 'text-slate-400'}`}>Notes:</span>
                  <p className={`italic ${isLight ? 'text-[#6B5B52]' : 'text-slate-300'}`}>{selectedEmployee.notes}</p>
                </div>
              )}
            </div>

            <div className={`flex justify-end pt-4 mt-2 border-t ${isLight ? 'border-[#E6E0D8]' : 'border-slate-800'}`}>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  isLight
                    ? 'bg-[#FAF8F5] hover:bg-[#F5EBE1] border-[#D8CEC3] text-[#49372B]'
                    : 'bg-slate-800 hover:bg-slate-700 border-transparent text-slate-200'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Employee Photo Preview Modal */}
      <EmployeePhotoPreviewModal
        isOpen={Boolean(previewEmployee)}
        onClose={() => setPreviewEmployee(null)}
        employee={previewEmployee}
      />

      {/* Camera Capture Modal */}
      <CameraCaptureModal
        isOpen={showCameraModal}
        onClose={() => setShowCameraModal(false)}
        onCapture={handleCapturedPhoto}
        isUploading={uploadingPhoto}
      />
    </div>
  );
};
