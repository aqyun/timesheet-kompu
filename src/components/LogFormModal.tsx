import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import {
  DIVISIONS,
  DivisionId,
  LogStatus,
  OUTPUT_CATEGORIES,
  OUTPUT_UNITS,
  TEAMS,
  TeamId,
  getDivisionById,
  getTeamById,
  getTeamsByDivision
} from '../data/organization';
import {
  EMPLOYEES,
  findEmployeeByName,
  getEmployeeById,
  getEmployeesByTeam,
  sanitizeNipForForm
} from '../data/employees';
import { getTodayIso } from '../data/seedLogs';
import { ActiveActor, getRoleLabel } from '../utils/rbacLogic';
import {
  TimeLogEntry,
  TimeLogFormInput,
  ValidationErrors,
  addHoursToTime,
  calculateDurationHours,
  formatHoursId,
  validateTimeLogInput
} from '../utils/timesheetLogic';

interface LogFormModalProps {
  isOpen: boolean;
  editingLog: TimeLogEntry | null;
  presetDivisionId?: DivisionId;
  presetTeamId?: TeamId;
  presetWorkDate?: string;
  presetActivityText?: string;
  presetEmployeeName?: string;
  presetEmployeeNip?: string;
  activeActor: ActiveActor;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (
    validated: {
      employeeName: string;
      employeeNip: string;
      divisionId: DivisionId;
      teamId: TeamId;
      workDate: string;
      startTime: string;
      endTime: string;
      durationHours: number;
      activityDescription: string;
      outputCategory: string;
      outputTitle: string;
      outputQuantity: number;
      outputUnit: string;
      evidenceUrl: string;
      notes: string;
      status: LogStatus;
    },
    editingId: string | null
  ) => Promise<void> | void;
}

const DURATION_PRESETS = [
  { hours: 1, label: '1 jam' },
  { hours: 2, label: '2 jam' },
  { hours: 3, label: '3 jam' },
  { hours: 4, label: '4 jam' },
  { hours: 7.5, label: '7,5 jam' }
];

export function LogFormModal({
  isOpen,
  editingLog,
  presetDivisionId,
  presetTeamId,
  presetWorkDate,
  presetActivityText,
  presetEmployeeName,
  presetEmployeeNip,
  activeActor,
  isSaving,
  onClose,
  onSubmit
}: LogFormModalProps) {
  const isStaffOnly = activeActor.role === 'pegawai';
  const isAdminActor = activeActor.role === 'admin';

  const [form, setForm] = useState<TimeLogFormInput>({
    employeeName: activeActor.nama,
    employeeNip: activeActor.nip,
    divisionId: activeActor.divisionId,
    teamId: activeActor.teamId,
    workDate: getTodayIso(),
    startTime: '08:00',
    endTime: '11:00',
    activityDescription: '',
    outputCategory: OUTPUT_CATEGORIES[0],
    outputTitle: '',
    outputQuantity: 1,
    outputUnit: 'Dokumen',
    evidenceUrl: '',
    notes: '',
    status: 'diajukan'
  });
  const [errors, setErrors] = useState<ValidationErrors>({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (editingLog) {
      setForm({
        employeeName: isStaffOnly ? activeActor.nama : editingLog.employeeName,
        employeeNip: isStaffOnly ? activeActor.nip : editingLog.employeeNip,
        divisionId: isStaffOnly ? activeActor.divisionId : editingLog.divisionId,
        teamId: isStaffOnly ? activeActor.teamId : editingLog.teamId,
        workDate: editingLog.workDate,
        startTime: editingLog.startTime,
        endTime: editingLog.endTime,
        activityDescription: editingLog.activityDescription,
        outputCategory: editingLog.outputCategory,
        outputTitle: editingLog.outputTitle,
        outputQuantity: editingLog.outputQuantity,
        outputUnit: editingLog.outputUnit,
        evidenceUrl: editingLog.evidenceUrl,
        notes: editingLog.notes,
        status:
          !isAdminActor && (editingLog.status === 'disetujui' || editingLog.status === 'revisi')
            ? 'diajukan'
            : editingLog.status
      });
    } else {
      const targetDivision: DivisionId = isStaffOnly
        ? activeActor.divisionId
        : (presetDivisionId ?? activeActor.divisionId);
      const teamsInDivision = getTeamsByDivision(targetDivision);
      const requestedTeam = isStaffOnly ? activeActor.teamId : (presetTeamId ?? activeActor.teamId);
      const targetTeam: TeamId =
        requestedTeam && teamsInDivision.some((t) => t.id === requestedTeam)
          ? requestedTeam
          : teamsInDivision[0].id;
      const teamInfo = getTeamById(targetTeam);

      setForm({
        employeeName: isStaffOnly ? activeActor.nama : (presetEmployeeName ?? activeActor.nama),
        employeeNip: sanitizeNipForForm(
          isStaffOnly ? activeActor.nip : (presetEmployeeNip ?? activeActor.nip)
        ),
        divisionId: targetDivision,
        teamId: targetTeam,
        workDate: presetWorkDate || getTodayIso(),
        startTime: '08:30',
        endTime: '11:30',
        activityDescription: presetActivityText?.trim() ?? '',
        outputCategory: teamInfo.defaultOutputCategory,
        outputTitle: '',
        outputQuantity: 1,
        outputUnit: 'Dokumen',
        evidenceUrl: '',
        notes: '',
        status: 'diajukan'
      });
    }
  }, [
    isOpen,
    editingLog,
    presetDivisionId,
    presetTeamId,
    presetWorkDate,
    presetActivityText,
    presetEmployeeName,
    presetEmployeeNip,
    activeActor,
    isStaffOnly,
    isAdminActor
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const teamsForDivision = getTeamsByDivision(form.divisionId);
  const liveDuration = calculateDurationHours(form.startTime, form.endTime);

  const handleDivisionChange = (nextDivision: DivisionId) => {
    const nextTeams = getTeamsByDivision(nextDivision);
    const nextTeam = nextTeams[0];
    setForm((prev) => ({
      ...prev,
      divisionId: nextDivision,
      teamId: nextTeam.id,
      outputCategory: nextTeam.defaultOutputCategory
    }));
    setErrors((prev) => ({ ...prev, divisionId: undefined, teamId: undefined }));
  };

  const handleTeamChange = (nextTeamId: TeamId) => {
    const teamInfo = getTeamById(nextTeamId);
    setForm((prev) => ({
      ...prev,
      teamId: nextTeamId,
      outputCategory: teamInfo.defaultOutputCategory
    }));
    setErrors((prev) => ({ ...prev, teamId: undefined }));
  };

  const matchedEmployee = findEmployeeByName(form.employeeName);
  const leadershipEmployees = EMPLOYEES.filter((e) => !e.inTeamRoster);

  const handleSelectDirectoryEmployee = (rawId: string) => {
    if (!rawId) return;
    const emp = getEmployeeById(Number(rawId));
    if (!emp) return;
    const teamInfo = getTeamById(emp.teamId);
    setForm((prev) => ({
      ...prev,
      employeeName: emp.nama,
      employeeNip: sanitizeNipForForm(emp.nip),
      divisionId: emp.divisionId,
      teamId: emp.teamId,
      outputCategory: teamInfo.defaultOutputCategory
    }));
    setErrors((prev) => ({
      ...prev,
      employeeName: undefined,
      employeeNip: undefined,
      divisionId: undefined,
      teamId: undefined
    }));
  };

  const handleApplyDurationPreset = (hours: number) => {
    const nextEnd = addHoursToTime(form.startTime, hours);
    setForm((prev) => ({ ...prev, endTime: nextEnd }));
    if (errors.endTime) setErrors((prev) => ({ ...prev, endTime: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const effectiveForm: TimeLogFormInput = isStaffOnly
      ? {
          ...form,
          employeeName: activeActor.nama,
          employeeNip: activeActor.nip,
          divisionId: activeActor.divisionId,
          teamId: activeActor.teamId
        }
      : form;

    const validation = validateTimeLogInput(effectiveForm);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const allowedStatus: LogStatus =
      !isAdminActor && (effectiveForm.status === 'disetujui' || effectiveForm.status === 'revisi')
        ? 'diajukan'
        : effectiveForm.status;

    await onSubmit(
      {
        employeeName: effectiveForm.employeeName.trim(),
        employeeNip: effectiveForm.employeeNip.trim(),
        divisionId: effectiveForm.divisionId,
        teamId: effectiveForm.teamId,
        workDate: effectiveForm.workDate,
        startTime: effectiveForm.startTime,
        endTime: effectiveForm.endTime,
        durationHours: validation.durationHours,
        activityDescription: effectiveForm.activityDescription.trim(),
        outputCategory: effectiveForm.outputCategory.trim(),
        outputTitle: effectiveForm.outputTitle.trim(),
        outputQuantity: validation.parsedQuantity,
        outputUnit: effectiveForm.outputUnit.trim(),
        evidenceUrl: effectiveForm.evidenceUrl.trim(),
        notes: effectiveForm.notes.trim(),
        status: allowedStatus
      },
      editingLog ? editingLog.id : null
    );
  };

  const activeDivisionInfo = getDivisionById(activeActor.divisionId);
  const activeTeamInfo = getTeamById(activeActor.teamId);

  const fieldBase =
    'w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border rounded-lg text-slate-950 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none transition-colors';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <motion.div
        initial={{ x: 28, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800 w-full max-w-xl h-full flex flex-col shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="log-modal-title" className="text-lg font-bold text-slate-950 dark:text-white">
              {editingLog ? 'Ubah Log Harian & Output' : 'Catat Log Harian & Output'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Biro Komunikasi Publik — Kementerian Perumahan dan Kawasan Permukiman
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir log harian"
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          id="timesheet-log-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex-1 overflow-y-auto px-6 py-5 space-y-5"
        >
          {isStaffOnly ? (
            <div
              data-testid="locked-staff-identity"
              className="p-4 bg-neutral-50/90 dark:bg-slate-900/70 border border-neutral-200/80 dark:border-slate-800 rounded-xl space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#007AFF] dark:text-sky-400">
                  Identitas Pelaksana ({getRoleLabel(activeActor.role)})
                </p>
                {activeActor.nip && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    NIP {activeActor.nip}
                  </span>
                )}
              </div>
              <p className="text-sm font-bold text-slate-950 dark:text-white">
                {activeActor.nama}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {activeActor.jabatan} · {activeTeamInfo.name} ({activeDivisionInfo.shortName})
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-neutral-200/70 dark:border-slate-800">
                Staf hanya dapat mencatat log harian pribadi. Verifikasi ACC dilakukan oleh Ketua Tim, Kepala Bagian, Kasubbag TU, atau Kepala Biro.
              </p>
            </div>
          ) : (
            <>
              {/* Pilih Cepat dari Daftar Pegawai Biro KP */}
              <div className="p-3.5 bg-neutral-50/90 dark:bg-slate-900/70 border border-neutral-200/80 dark:border-slate-800 rounded-xl space-y-2">
                <label
                  htmlFor="log-employee-directory"
                  className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  Pilih dari Daftar Pegawai Biro KP ({EMPLOYEES.length} Pegawai)
                </label>
                <select
                  id="log-employee-directory"
                  value={matchedEmployee ? String(matchedEmployee.id) : ''}
                  onChange={(e) => handleSelectDirectoryEmployee(e.target.value)}
                  className={`${fieldBase} border-slate-300 dark:border-slate-700 focus:border-[#007AFF] dark:focus:border-sky-500`}
                >
                  <option value="">— Pilih pegawai untuk isi otomatis NIP &amp; unit kerja —</option>
                  <optgroup label="Pimpinan Biro & Kepala Bagian">
                    {leadershipEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.nama} — {emp.jabatan}
                      </option>
                    ))}
                  </optgroup>
                  {TEAMS.map((team) => (
                    <optgroup key={team.id} label={team.name}>
                      {getEmployeesByTeam(team.id).map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.nama}
                          {emp.structuralRole === 'ketua-tim'
                            ? ' (Ketua Tim)'
                            : emp.structuralRole === 'kasubbag'
                              ? ' (Kasubbag TU)'
                              : ''}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
                {matchedEmployee && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {matchedEmployee.jabatan}
                    {matchedEmployee.gol !== '-' ? ` · Gol. ${matchedEmployee.gol}` : ''}
                  </p>
                )}
              </div>

              {/* Pegawai & NIP */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="log-employee-name"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Nama Pegawai <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="log-employee-name"
                    type="text"
                    maxLength={100}
                    value={form.employeeName}
                    onChange={(e) => {
                      setForm({ ...form, employeeName: e.target.value });
                      if (errors.employeeName) setErrors({ ...errors, employeeName: undefined });
                    }}
                    placeholder="Contoh: Refly Saprilaturyandi, S.Kom."
                    className={`${fieldBase} ${
                      errors.employeeName
                        ? 'border-red-500 focus:border-red-600'
                        : 'border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500'
                    }`}
                  />
                  {errors.employeeName && (
                    <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {errors.employeeName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="log-employee-nip"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    NIP (Opsional)
                  </label>
                  <input
                    id="log-employee-nip"
                    type="text"
                    maxLength={24}
                    value={form.employeeNip}
                    onChange={(e) => {
                      setForm({ ...form, employeeNip: e.target.value });
                      if (errors.employeeNip) setErrors({ ...errors, employeeNip: undefined });
                    }}
                    placeholder="19900412 201603 1 002"
                    className={`${fieldBase} font-mono ${
                      errors.employeeNip
                        ? 'border-red-500 focus:border-red-600'
                        : 'border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500'
                    }`}
                  />
                  {errors.employeeNip && (
                    <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {errors.employeeNip}
                    </p>
                  )}
                </div>
              </div>

              {/* Struktur Unit */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="log-division"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Bagian / Subbagian <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="log-division"
                    value={form.divisionId}
                    onChange={(e) => handleDivisionChange(e.target.value as DivisionId)}
                    className={`${fieldBase} border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500`}
                  >
                    {DIVISIONS.map((div) => (
                      <option key={div.id} value={div.id}>
                        {div.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="log-team"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Tim Kerja / Unit <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="log-team"
                    value={form.teamId}
                    onChange={(e) => handleTeamChange(e.target.value as TeamId)}
                    className={`${fieldBase} border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500`}
                  >
                    {teamsForDivision.map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.name}
                      </option>
                    ))}
                  </select>
                  {errors.teamId && (
                    <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
                      {errors.teamId}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Waktu & Quick Duration Presets */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="log-date"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Tanggal Kerja <span className="text-red-600">*</span>
                </label>
                <input
                  id="log-date"
                  type="date"
                  value={form.workDate}
                  onChange={(e) => {
                    setForm({ ...form, workDate: e.target.value });
                    if (errors.workDate) setErrors({ ...errors, workDate: undefined });
                  }}
                  className={`${fieldBase} font-mono border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500`}
                />
                {errors.workDate && (
                  <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
                    {errors.workDate}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="log-start-time"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Jam Mulai <span className="text-red-600">*</span>
                </label>
                <input
                  id="log-start-time"
                  type="time"
                  value={form.startTime}
                  onChange={(e) => {
                    setForm({ ...form, startTime: e.target.value });
                    if (errors.startTime || errors.endTime) {
                      setErrors({ ...errors, startTime: undefined, endTime: undefined });
                    }
                  }}
                  className={`${fieldBase} font-mono border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500`}
                />
              </div>

              <div>
                <label
                  htmlFor="log-end-time"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Jam Selesai <span className="text-red-600">*</span>
                </label>
                <input
                  id="log-end-time"
                  type="time"
                  value={form.endTime}
                  onChange={(e) => {
                    setForm({ ...form, endTime: e.target.value });
                    if (errors.endTime) setErrors({ ...errors, endTime: undefined });
                  }}
                  className={`${fieldBase} font-mono ${
                    errors.endTime
                      ? 'border-red-500 focus:border-red-600'
                      : 'border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500'
                  }`}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-lg">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
                  Durasi cepat:
                </span>
                {DURATION_PRESETS.map((preset) => {
                  const isMatch = Math.abs(liveDuration - preset.hours) < 0.01;
                  return (
                    <button
                      key={preset.hours}
                      type="button"
                      onClick={() => handleApplyDurationPreset(preset.hours)}
                      className={`px-2 py-1 text-[11px] font-mono tabular-nums rounded-md transition-colors whitespace-nowrap ${
                        isMatch
                          ? 'bg-[#007AFF] text-white'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs font-mono tabular-nums font-semibold text-[#007AFF] dark:text-sky-400 whitespace-nowrap">
                {liveDuration > 0 ? `${formatHoursId(liveDuration)} jam` : 'Tidak valid'}
              </span>
            </div>

            {errors.endTime && (
              <p role="alert" className="text-xs text-red-700 dark:text-red-400">
                {errors.endTime}
              </p>
            )}
          </div>

          {/* Uraian Kegiatan */}
          <div>
            <label
              htmlFor="log-activity"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Uraian Kegiatan Harian <span className="text-red-600">*</span>
            </label>
            <textarea
              id="log-activity"
              rows={3}
              maxLength={400}
              value={form.activityDescription}
              onChange={(e) => {
                setForm({ ...form, activityDescription: e.target.value });
                if (errors.activityDescription) {
                  setErrors({ ...errors, activityDescription: undefined });
                }
              }}
              placeholder="Jelaskan aktivitas spesifik yang dilakukan pada rentang waktu tersebut..."
              className={`${fieldBase} ${
                errors.activityDescription
                  ? 'border-red-500 focus:border-red-600'
                  : 'border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500'
              }`}
            />
            {errors.activityDescription && (
              <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
                {errors.activityDescription}
              </p>
            )}
          </div>

          {/* Rincian Output */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-200">
              Rincian Output Pekerjaan
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="log-output-category"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Kategori Output <span className="text-red-600">*</span>
                </label>
                <select
                  id="log-output-category"
                  value={form.outputCategory}
                  onChange={(e) => setForm({ ...form, outputCategory: e.target.value })}
                  className={`${fieldBase} border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500`}
                >
                  {OUTPUT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="log-output-qty"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Volume <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="log-output-qty"
                    type="number"
                    min={1}
                    max={10000}
                    value={form.outputQuantity}
                    onChange={(e) => {
                      setForm({ ...form, outputQuantity: e.target.value });
                      if (errors.outputQuantity) {
                        setErrors({ ...errors, outputQuantity: undefined });
                      }
                    }}
                    className={`${fieldBase} font-mono tabular-nums ${
                      errors.outputQuantity
                        ? 'border-red-500 focus:border-red-600'
                        : 'border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500'
                    }`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="log-output-unit"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Satuan <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="log-output-unit"
                    value={form.outputUnit}
                    onChange={(e) => setForm({ ...form, outputUnit: e.target.value })}
                    className={`${fieldBase} border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500`}
                  >
                    {OUTPUT_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            {errors.outputQuantity && (
              <p role="alert" className="-mt-2 text-xs text-red-700 dark:text-red-400">
                {errors.outputQuantity}
              </p>
            )}

            <div>
              <label
                htmlFor="log-output-title"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Judul / Deskripsi Output Konkret <span className="text-red-600">*</span>
              </label>
              <input
                id="log-output-title"
                type="text"
                maxLength={200}
                value={form.outputTitle}
                onChange={(e) => {
                  setForm({ ...form, outputTitle: e.target.value });
                  if (errors.outputTitle) setErrors({ ...errors, outputTitle: undefined });
                }}
                placeholder="Contoh: Siaran Pers Progres Program 3 Juta Rumah Tahap II"
                className={`${fieldBase} ${
                  errors.outputTitle
                    ? 'border-red-500 focus:border-red-600'
                    : 'border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500'
                }`}
              />
              {errors.outputTitle && (
                <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
                  {errors.outputTitle}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="log-evidence-url"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Tautan Bukti Dukung (Opsional)
                </label>
                <input
                  id="log-evidence-url"
                  type="url"
                  maxLength={300}
                  value={form.evidenceUrl}
                  onChange={(e) => {
                    setForm({ ...form, evidenceUrl: e.target.value });
                    if (errors.evidenceUrl) setErrors({ ...errors, evidenceUrl: undefined });
                  }}
                  placeholder="https://pkp.go.id/..."
                  className={`${fieldBase} ${
                    errors.evidenceUrl
                      ? 'border-red-500 focus:border-red-600'
                      : 'border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500'
                  }`}
                />
                {errors.evidenceUrl && (
                  <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">
                    {errors.evidenceUrl}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="log-status"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Status Log
                </label>
                <select
                  id="log-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as LogStatus })}
                  className={`${fieldBase} border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500`}
                >
                  <option value="draf">Draf</option>
                  <option value="diajukan">Diajukan</option>
                  {isAdminActor && <option value="disetujui">Disetujui</option>}
                  {isAdminActor && <option value="revisi">Perlu Revisi</option>}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="log-notes"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Log Activity (Opsional)
              </label>
              <input
                id="log-notes"
                type="text"
                maxLength={300}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Rincian log activity, koordinasi, nomor surat, atau tindak lanjut..."
                className={`${fieldBase} border-slate-300 dark:border-slate-700 focus:border-[#1D4ED8] dark:focus:border-blue-500`}
              />
            </div>
          </div>
        </form>

        {/* Drawer Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-neutral-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-full hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="submit"
            form="timesheet-log-form"
            disabled={isSaving}
            className="px-5 py-2 text-sm font-medium text-white bg-[#007AFF] rounded-full hover:bg-[#0066D6] transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {isSaving ? 'Menyimpan...' : editingLog ? 'Simpan Perubahan' : 'Simpan Log'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
