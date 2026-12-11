import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  DIVISIONS,
  DivisionId,
  TEAMS,
  TeamId,
  getTeamsByDivision
} from '../data/organization';
import {
  EMPLOYEES,
  findEmployeeByName,
  getEmployeeById,
  getEmployeesByTeam,
  sanitizeNipForForm
} from '../data/employees';
import { EmployeeProfile } from '../firebase';
import { Select } from './Select';

interface ProfileModalProps {
  isOpen: boolean;
  profile: EmployeeProfile | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (nextProfile: EmployeeProfile) => Promise<void>;
}

export function ProfileModal({
  isOpen,
  profile,
  isSaving,
  onClose,
  onSave
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState('');
  const [nip, setNip] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [divisionId, setDivisionId] = useState<DivisionId>('bagian-1');
  const [teamId, setTeamId] = useState<TeamId>('tim-media-sosial');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !profile) return;
    setDisplayName(profile.displayName);
    setNip(profile.nip);
    setJabatan(profile.jabatan);
    setDivisionId(profile.divisionId);
    setTeamId(profile.teamId);
    setError(null);
  }, [isOpen, profile]);

  if (!isOpen || !profile) return null;

  const teamsInDivision = getTeamsByDivision(divisionId);
  const matchedEmployee = findEmployeeByName(displayName);
  const leadershipEmployees = EMPLOYEES.filter((e) => !e.inTeamRoster);

  const handleSelectDirectoryEmployee = (rawId: string) => {
    if (!rawId) return;
    const emp = getEmployeeById(Number(rawId));
    if (!emp) return;
    setDisplayName(emp.nama);
    setNip(sanitizeNipForForm(emp.nip));
    setJabatan(emp.jabatan);
    setDivisionId(emp.divisionId);
    setTeamId(emp.teamId);
    setError(null);
  };

  const handleDivisionChange = (nextDiv: DivisionId) => {
    setDivisionId(nextDiv);
    const teams = getTeamsByDivision(nextDiv);
    setTeamId(teams[0].id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length < 2) {
      setError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!/^[0-9 ]*$/.test(nip.trim())) {
      setError('NIP hanya boleh berisi angka dan spasi.');
      return;
    }
    setError(null);
    await onSave({
      ...profile,
      displayName: displayName.trim(),
      nip: nip.trim(),
      jabatan: jabatan.trim(),
      divisionId,
      teamId
    });
  };

  const fieldCls =
    'w-full px-3 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-950 dark:text-slate-100 focus:outline-none focus:border-brand-500 dark:focus:border-brand-400';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="bg-white dark:bg-night-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 id="profile-modal-title" className="text-base font-bold text-slate-950 dark:text-white">
              Profil Unit Kerja Pegawai
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Identitas bawaan untuk pencatatan log harian Anda
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup profil unit kerja"
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <p
              role="alert"
              className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-3 py-2"
            >
              {error}
            </p>
          )}

          <div>
            <label
              htmlFor="prof-employee-directory"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Isi Cepat dari Daftar Pegawai Biro KP ({EMPLOYEES.length} Pegawai)
            </label>
            <Select
              id="prof-employee-directory"
              value={matchedEmployee ? String(matchedEmployee.id) : ''}
              onChange={(e) => handleSelectDirectoryEmployee(e.target.value)}
              className={fieldCls}
            >
              <option value="">— Pilih nama Anda dari daftar resmi —</option>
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
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="prof-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Nama Lengkap
            </label>
            <input
              id="prof-name"
              type="text"
              maxLength={100}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={fieldCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-nip" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                NIP
              </label>
              <input
                id="prof-nip"
                type="text"
                maxLength={24}
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="19900101 201801 1 001"
                className={`${fieldCls} font-mono`}
              />
            </div>

            <div>
              <label htmlFor="prof-jabatan" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Jabatan
              </label>
              <input
                id="prof-jabatan"
                type="text"
                maxLength={120}
                value={jabatan}
                onChange={(e) => setJabatan(e.target.value)}
                placeholder="Pranata Humas Ahli Muda"
                className={fieldCls}
              />
            </div>
          </div>

          <div>
            <label htmlFor="prof-division" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Bagian / Subbagian
            </label>
            <Select
              id="prof-division"
              value={divisionId}
              onChange={(e) => handleDivisionChange(e.target.value as DivisionId)}
              className={fieldCls}
            >
              {DIVISIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="prof-team" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Tim Kerja / Unit
            </label>
            <Select
              id="prof-team"
              value={teamId}
              onChange={(e) => setTeamId(e.target.value as TeamId)}
              className={fieldCls}
            >
              {teamsInDivision.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 text-sm font-medium text-white bg-brand-gradient rounded-lg hover:bg-brand-700 disabled:opacity-50"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
