import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  Plus,
  Search,
  UserCheck,
  Users,
  X
} from 'lucide-react';
import {
  BUREAU_INFO,
  DIVISIONS,
  DivisionId,
  TEAMS,
  TeamId
} from '../data/organization';
import {
  EMPLOYEES,
  EmployeeDirectoryRecord,
  getBureauHead,
  getDivisionHead,
  getTeamLead,
  getTeamMembers
} from '../data/employees';
import { UnitAggregate, formatHoursId } from '../utils/timesheetLogic';
import { ActiveActor } from '../utils/rbacLogic';

interface StructureViewProps {
  unitAggregates: UnitAggregate[];
  activeActor: ActiveActor;
  onViewTeamLogs: (divisionId: DivisionId, teamId: TeamId) => void;
  onAddLogForTeam: (divisionId: DivisionId, teamId: TeamId) => void;
  onAddLogForEmployee: (employee: EmployeeDirectoryRecord) => void;
}

function matchesQuery(emp: EmployeeDirectoryRecord, q: string): boolean {
  if (!q) return true;
  const hay = `${emp.nama} ${emp.nip} ${emp.jabatan} ${emp.pangkat} ${emp.gol}`.toLowerCase();
  return hay.includes(q);
}

export function StructureView({
  unitAggregates,
  activeActor,
  onViewTeamLogs,
  onAddLogForTeam,
  onAddLogForEmployee
}: StructureViewProps) {
  const [selectedDiv, setSelectedDiv] = useState<DivisionId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showOrgChart, setShowOrgChart] = useState(false);
  const [expandedTeams, setExpandedTeams] = useState<Record<string, boolean>>({});

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const bureauHead = getBureauHead();
  const aggregateMap = new Map(unitAggregates.map((u) => [u.teamId, u]));
  const maxUnitHours = Math.max(...unitAggregates.map((u) => u.totalHours), 1);

  const visibleDivisions =
    selectedDiv === 'all' ? DIVISIONS : DIVISIONS.filter((d) => d.id === selectedDiv);

  const totalMatchingEmployees = useMemo(() => {
    if (!normalizedQuery) return EMPLOYEES.length;
    return EMPLOYEES.filter((e) => matchesQuery(e, normalizedQuery)).length;
  }, [normalizedQuery]);

  const toggleTeamRoster = (teamId: TeamId) => {
    setExpandedTeams((prev) => ({
      ...prev,
      [teamId]: !(prev[teamId] ?? true)
    }));
  };

  const bureauHeadMatches = !normalizedQuery || matchesQuery(bureauHead, normalizedQuery);

  const isSelfEmployee = (emp: EmployeeDirectoryRecord) =>
    activeActor.employeeId === emp.id ||
    activeActor.nama.trim().toLowerCase() === emp.nama.trim().toLowerCase();

  const canCreateForEmployee = (emp: EmployeeDirectoryRecord) =>
    activeActor.role === 'admin' || isSelfEmployee(emp);

  const canCreateForTeam = (teamId: TeamId) =>
    activeActor.role === 'admin' || activeActor.teamId === teamId;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-neutral-500 dark:text-slate-400">
            {BUREAU_INFO.ministry} · {EMPLOYEES.length} Pegawai Resmi
          </p>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-neutral-950 dark:text-white [text-wrap:balance]">
            Struktur &amp; Daftar Pegawai Biro Komunikasi Publik
          </h1>
          <p className="text-sm text-neutral-500 dark:text-slate-400 max-w-3xl leading-relaxed">
            Terdiri atas 2 Bagian (8 Tim Kerja) dan 1 Subbagian Tata Usaha. Cari pegawai untuk melihat unit kerja atau klik tombol catat log untuk langsung mengisi timesheet.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowOrgChart((prev) => !prev)}
          aria-expanded={showOrgChart}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-neutral-800 dark:text-slate-100 bg-white dark:bg-night-900 border border-neutral-200/90 dark:border-slate-700 rounded-full hover:bg-neutral-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap self-start lg:self-auto shrink-0"
        >
          <ImageIcon className="w-3.5 h-3.5 text-brand-600 dark:text-brand-300" />
          <span>{showOrgChart ? 'Tutup Bagan Resmi' : 'Lihat Bagan Resmi'}</span>
        </button>
      </div>

      {/* Collapsible Official Org Chart Image */}
      {showOrgChart && (
        <section
          aria-label="Bagan struktur organisasi resmi Biro Komunikasi Publik"
          className="bg-white dark:bg-night-900 border border-neutral-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <div className="px-5 py-3.5 border-b border-neutral-100 dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-neutral-950 dark:text-white">
                Bagan Organisasi Resmi Biro Komunikasi Publik
              </h2>
              <p className="text-xs text-neutral-500 dark:text-slate-400">
                Susunan Pimpinan, 2 Bagian (8 Tim Kerja), dan Subbagian Tata Usaha Kementerian PKP
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOrgChart(false)}
              aria-label="Tutup pratinjau bagan resmi"
              className="p-1.5 text-neutral-500 hover:text-neutral-950 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 bg-white overflow-x-auto">
            <img
              src={BUREAU_INFO.orgChartImageUrl}
              alt="Bagan Struktur Organisasi Biro Komunikasi Publik Kementerian Perumahan dan Kawasan Permukiman"
              className="w-full min-w-[720px] h-auto rounded-xl object-contain"
            />
          </div>
        </section>
      )}

      {/* Search + Division Filter Bar */}
      <div className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <label htmlFor="structure-employee-search" className="sr-only">
            Cari nama pegawai, NIP, jabatan, atau tim kerja
          </label>
          <Search
            className="w-4 h-4 text-neutral-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="structure-employee-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama pegawai, NIP, atau jabatan..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-neutral-50/80 dark:bg-slate-900 border border-neutral-200/80 dark:border-slate-700 rounded-xl text-neutral-900 dark:text-slate-100 placeholder:text-neutral-400 dark:placeholder:text-slate-500 focus:outline-none focus:bg-white dark:focus:bg-slate-950 focus:border-brand-500 transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5">
          {normalizedQuery && (
            <span className="text-xs font-mono tabular-nums text-neutral-500 dark:text-slate-400">
              {totalMatchingEmployees} pegawai cocok
            </span>
          )}
          <div
            role="group"
            aria-label="Filter tampilan struktur organisasi"
            className="inline-flex items-center gap-1 p-1 bg-neutral-100 dark:bg-slate-900 rounded-xl"
          >
            {(
              [
                { id: 'all', label: 'Semua (9 Unit)' },
                { id: 'bagian-1', label: 'Bagian PPP' },
                { id: 'bagian-2', label: 'Bagian PDHM' },
                { id: 'subbag-tu', label: 'Subbag TU' }
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedDiv(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  selectedDiv === tab.id
                    ? 'bg-white dark:bg-slate-800 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Kepala Biro Komunikasi Publik Executive Card */}
      {selectedDiv === 'all' && bureauHeadMatches && (
        <section
          aria-label="Kepala Biro Komunikasi Publik"
          className="bg-white dark:bg-night-900 border border-neutral-200/90 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-500/15 text-brand-600 dark:text-brand-300 inline-flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-300">
                {BUREAU_INFO.headTitle}
              </p>
              <h2 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white mt-0.5">
                {bureauHead.nama}
              </h2>
              <p className="text-xs text-neutral-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                NIP {bureauHead.nip} · {bureauHead.pangkat} ({bureauHead.gol})
              </p>
            </div>
          </div>

          {canCreateForEmployee(bureauHead) && (
            <button
              type="button"
              onClick={() => onAddLogForEmployee(bureauHead)}
              aria-label={`Catat log untuk ${bureauHead.nama}`}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-slate-200 bg-neutral-50 dark:bg-slate-900 border border-neutral-200/90 dark:border-slate-700 rounded-full hover:bg-neutral-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap self-start sm:self-center shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Catat Log Pimpinan</span>
            </button>
          )}
        </section>
      )}

      {/* Divisions & Working Teams */}
      {visibleDivisions.map((division, divIdx) => {
        const divisionHead = getDivisionHead(division.id);
        const divisionTeams = TEAMS.filter((t) => t.divisionId === division.id);

        const filteredTeams = divisionTeams.filter((team) => {
          if (!normalizedQuery) return true;
          const teamTextMatches =
            team.name.toLowerCase().includes(normalizedQuery) ||
            team.shortName.toLowerCase().includes(normalizedQuery);
          const lead = getTeamLead(team.id);
          const members = getTeamMembers(team.id);
          const headMatches = divisionHead ? matchesQuery(divisionHead, normalizedQuery) : false;
          return (
            teamTextMatches ||
            headMatches ||
            (lead && matchesQuery(lead, normalizedQuery)) ||
            members.some((m) => matchesQuery(m, normalizedQuery))
          );
        });

        if (filteredTeams.length === 0) return null;

        const totalHours = divisionTeams.reduce(
          (sum, t) => sum + (aggregateMap.get(t.id)?.totalHours ?? 0),
          0
        );
        const totalLogs = divisionTeams.reduce(
          (sum, t) => sum + (aggregateMap.get(t.id)?.logsCount ?? 0),
          0
        );
        const totalOutputs = divisionTeams.reduce(
          (sum, t) => sum + (aggregateMap.get(t.id)?.totalOutputVolume ?? 0),
          0
        );
        const divisionPeopleCount = EMPLOYEES.filter((e) => e.divisionId === division.id && e.structuralRole !== 'kepala-biro').length;

        return (
          <section key={division.id} className="space-y-4">
            {/* Division Header with Real Kabag / Kasubbag */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-3.5 border-b border-neutral-200/80 dark:border-slate-800">
              <div className="space-y-1">
                <p className="text-xs font-medium text-brand-600 dark:text-brand-300">
                  {division.shortName} ·{' '}
                  {division.type === 'bagian'
                    ? `${divisionTeams.length} Tim Kerja`
                    : '1 Subbagian'}{' '}
                  · {divisionPeopleCount} Pegawai
                </p>
                <h2 className="text-lg font-bold text-neutral-950 dark:text-white">
                  {division.name}
                </h2>
                {divisionHead && (
                  <p className="text-xs text-neutral-600 dark:text-slate-300">
                    <span className="text-neutral-500 dark:text-slate-400">
                      {division.type === 'bagian' ? 'Kepala Bagian: ' : 'Kepala Subbagian: '}
                    </span>
                    <span className="font-semibold text-neutral-900 dark:text-white">
                      {divisionHead.nama}
                    </span>
                    <span className="font-mono text-[11px] text-neutral-500 dark:text-slate-400 ml-1.5">
                      (NIP {divisionHead.nip} · {divisionHead.gol})
                    </span>
                  </p>
                )}
              </div>

              <div className="text-xs font-mono tabular-nums text-neutral-600 dark:text-slate-400 whitespace-nowrap shrink-0">
                {formatHoursId(Math.round(totalHours * 100) / 100)} jam · {totalLogs} log ·{' '}
                {totalOutputs.toLocaleString('id-ID')} output
              </div>
            </div>

            <div
              className={`grid grid-cols-1 ${
                filteredTeams.length > 1 ? 'md:grid-cols-2' : 'md:grid-cols-1 max-w-3xl'
              } gap-4`}
            >
              {filteredTeams.map((team) => {
                const stats = aggregateMap.get(team.id);
                const teamHours = stats?.totalHours ?? 0;
                const loadPct = Math.min(100, Math.round((teamHours / maxUnitHours) * 100));
                const lead = getTeamLead(team.id);
                const allMembers = getTeamMembers(team.id);
                const visibleMembers = normalizedQuery
                  ? allMembers.filter((m) => matchesQuery(m, normalizedQuery))
                  : allMembers;
                const rosterOpen = normalizedQuery ? true : (expandedTeams[team.id] ?? true);
                const totalTeamPeople = (lead ? 1 : 0) + allMembers.length;

                return (
                  <article
                    key={team.id}
                    className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] hover:border-neutral-300 dark:hover:border-slate-700 transition-colors flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between gap-2 text-xs text-neutral-500 dark:text-slate-400">
                        <span className="font-medium text-brand-600 dark:text-brand-300">
                          {division.shortName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Users className="w-3 h-3" />
                          {totalTeamPeople} orang
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-neutral-950 dark:text-white leading-snug">
                          {team.name}
                        </h3>
                        <p className="text-xs text-neutral-500 dark:text-slate-400 mt-1 leading-relaxed">
                          {team.mandate}
                        </p>
                      </div>

                      {/* Ketua Tim / Kasubbag Row */}
                      {lead && (
                        <div className="p-3 bg-neutral-50/90 dark:bg-slate-900/70 border border-neutral-200/70 dark:border-slate-800 rounded-xl flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[10px] font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-300">
                              {team.id === 'subbag-tata-usaha' ? 'Kasubbag TU' : 'Ketua Tim'}
                            </p>
                            <p className="text-xs font-semibold text-neutral-950 dark:text-white truncate mt-0.5">
                              {lead.nama}
                            </p>
                            <p className="text-[11px] text-neutral-500 dark:text-slate-400 truncate">
                              {lead.jabatan} · <span className="font-mono">{lead.gol}</span>
                            </p>
                          </div>
                          {canCreateForEmployee(lead) && (
                            <button
                              type="button"
                              onClick={() => onAddLogForEmployee(lead)}
                              aria-label={`Catat log untuk ${lead.nama}`}
                              className="px-2.5 py-1 text-[11px] font-medium text-brand-600 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-500/15 rounded-lg transition-colors whitespace-nowrap shrink-0"
                            >
                              {isSelfEmployee(lead) ? '+ Log Saya' : '+ Log'}
                            </button>
                          )}
                        </div>
                      )}

                      {/* Anggota Tim Roster */}
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => toggleTeamRoster(team.id)}
                          aria-expanded={rosterOpen}
                          className="w-full flex items-center justify-between text-xs font-medium text-neutral-600 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white py-1"
                        >
                          <span>
                            Anggota Tim ({visibleMembers.length}
                            {normalizedQuery && visibleMembers.length !== allMembers.length
                              ? ` / ${allMembers.length}`
                              : ''}
                            )
                          </span>
                          {rosterOpen ? (
                            <ChevronUp className="w-3.5 h-3.5 text-neutral-400" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-neutral-400" />
                          )}
                        </button>

                        {rosterOpen && visibleMembers.length > 0 && (
                          <ul className="divide-y divide-neutral-100 dark:divide-slate-800/80 border border-neutral-100 dark:border-slate-800/90 rounded-xl overflow-hidden">
                            {visibleMembers.map((member) => (
                              <li
                                key={member.id}
                                className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-neutral-50/80 dark:hover:bg-slate-800/40 transition-colors"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-medium text-neutral-900 dark:text-slate-100 truncate">
                                    {member.nama}
                                  </p>
                                  <p className="text-[11px] text-neutral-500 dark:text-slate-400 truncate">
                                    {member.jabatan}
                                    {member.gol !== '-' ? ` · ${member.gol}` : ''}
                                  </p>
                                </div>
                                {canCreateForEmployee(member) && (
                                  <button
                                    type="button"
                                    onClick={() => onAddLogForEmployee(member)}
                                    aria-label={`Catat log untuk ${member.nama}`}
                                    className="px-2 py-1 text-[11px] font-medium text-neutral-600 dark:text-slate-300 hover:text-brand-600 dark:hover:text-brand-400 hover:bg-brand-50/70 dark:hover:bg-brand-500/15 rounded-md transition-colors whitespace-nowrap shrink-0"
                                  >
                                    {isSelfEmployee(member) ? '+ Log Saya' : '+ Log'}
                                  </button>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {/* Metrics & Team Actions */}
                    <div className="pt-4 border-t border-neutral-100 dark:border-slate-800 space-y-3.5">
                      <div className="space-y-2">
                        <div className="grid grid-cols-3 gap-3">
                          <div>
                            <p className="text-[11px] text-neutral-500 dark:text-slate-400">Total Jam</p>
                            <p className="text-base font-bold font-mono tabular-nums text-neutral-950 dark:text-white mt-0.5">
                              {formatHoursId(teamHours)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-neutral-500 dark:text-slate-400">Entri Log</p>
                            <p className="text-base font-bold font-mono tabular-nums text-neutral-950 dark:text-white mt-0.5">
                              {stats?.logsCount ?? 0}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-neutral-500 dark:text-slate-400">Volume Output</p>
                            <p className="text-base font-bold font-mono tabular-nums text-neutral-950 dark:text-white mt-0.5">
                              {(stats?.totalOutputVolume ?? 0).toLocaleString('id-ID')}
                            </p>
                          </div>
                        </div>

                        <div className="h-1.5 w-full bg-neutral-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand-gradient rounded-full transition-all duration-300"
                            style={{ width: `${teamHours > 0 ? Math.max(loadPct, 6) : 0}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onViewTeamLogs(division.id, team.id)}
                          aria-label={`Lihat log tim ${team.name}`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-neutral-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-neutral-200/90 dark:border-slate-700 rounded-full hover:bg-neutral-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                        >
                          <span>Lihat Log Tim</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        {canCreateForTeam(team.id) && (
                          <button
                            type="button"
                            onClick={() => onAddLogForTeam(division.id, team.id)}
                            aria-label={`Catat log untuk ${team.name}`}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-brand-gradient rounded-full hover:brightness-110 transition-colors whitespace-nowrap shrink-0"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Catat Log</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Empty Search State */}
      {normalizedQuery && totalMatchingEmployees === 0 && (
        <div className="bg-white dark:bg-night-900 border border-neutral-200/85 dark:border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-neutral-900 dark:text-white">
            Pegawai &ldquo;{searchQuery}&rdquo; tidak ditemukan
          </p>
          <p className="text-xs text-neutral-500 dark:text-slate-400">
            Coba kata kunci nama, NIP, atau jabatan lain, atau hapus kata pencarian untuk menampilkan seluruh 55 pegawai Biro Komunikasi Publik.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mt-2 px-4 py-1.5 text-xs font-medium text-brand-600 dark:text-brand-300 hover:underline"
          >
            Tampilkan Semua Pegawai
          </button>
        </div>
      )}
    </div>
  );
}
