import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { DIVISIONS, DivisionId, getDivisionById, getTeamById } from '../data/organization';
import {
  LogFilters,
  TimeLogEntry,
  buildTimesheetCsv,
  computeEmployeeAggregates,
  computeUnitAggregates,
  filterTimeLogs,
  formatHoursId
} from '../utils/timesheetLogic';
import { getTodayIso } from '../data/seedLogs';
import { Select } from './Select';

interface ReportsViewProps {
  logs: TimeLogEntry[];
}

export function ReportsView({ logs }: ReportsViewProps) {
  const [divisionId, setDivisionId] = useState<DivisionId | 'all'>('all');
  const [dateScope, setDateScope] = useState<LogFilters['dateScope']>('all');

  const scopedLogs = useMemo(() => {
    return filterTimeLogs(
      logs,
      {
        search: '',
        divisionId,
        teamId: 'all',
        status: 'all',
        dateScope
      },
      getTodayIso()
    );
  }, [logs, divisionId, dateScope]);

  const unitAggregates = useMemo(() => {
    const all = computeUnitAggregates(scopedLogs);
    return divisionId === 'all' ? all : all.filter((u) => u.divisionId === divisionId);
  }, [scopedLogs, divisionId]);

  const employeeAggregates = useMemo(
    () => computeEmployeeAggregates(scopedLogs),
    [scopedLogs]
  );

  const grandTotalHours =
    Math.round(scopedLogs.reduce((s, l) => s + l.durationHours, 0) * 100) / 100;
  const grandTotalOutput = scopedLogs.reduce((s, l) => s + l.outputQuantity, 0);
  const grandTotalApproved = scopedLogs.filter((l) => l.status === 'disetujui').length;

  const divisionComparison = useMemo(() => {
    return DIVISIONS.map((div) => {
      const divLogs = scopedLogs.filter((l) => l.divisionId === div.id);
      const hours = Math.round(divLogs.reduce((s, l) => s + l.durationHours, 0) * 100) / 100;
      const outputs = divLogs.reduce((s, l) => s + l.outputQuantity, 0);
      const sharePct = grandTotalHours > 0 ? Math.round((hours / grandTotalHours) * 100) : 0;
      return {
        division: div,
        hours,
        outputs,
        logsCount: divLogs.length,
        sharePct
      };
    });
  }, [scopedLogs, grandTotalHours]);

  const handleExportCsv = () => {
    const csv = buildTimesheetCsv(scopedLogs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `timesheet-biro-kp-pkp-${getTodayIso()}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-7">
      {/* Header + Export Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-[28px] sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white">
            Rekapitulasi & Ekspor Laporan
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Ringkasan beban jam kerja dan capaian output per tim maupun per pegawai Biro Komunikasi Publik Kementerian PKP.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={scopedLogs.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-brand-gradient rounded-lg hover:bg-brand-700 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            <span>Unduh CSV Timesheet</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak Laporan</span>
          </button>
        </div>
      </div>

      {/* Report Scope Controls */}
      <div className="bg-white dark:bg-night-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="report-division"
              className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
            >
              Struktur Unit
            </label>
            <Select
              id="report-division"
              value={divisionId}
              onChange={(e) => setDivisionId(e.target.value as DivisionId | 'all')}
              className="px-3 py-1.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-brand-500"
            >
              <option value="all">Seluruh Biro (2 Bagian & Subbag TU)</option>
              {DIVISIONS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="report-period"
              className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
            >
              Periode
            </label>
            <Select
              id="report-period"
              value={dateScope}
              onChange={(e) => setDateScope(e.target.value as LogFilters['dateScope'])}
              className="px-3 py-1.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none focus:border-brand-500"
            >
              <option value="all">Semua Tanggal</option>
              <option value="month">Bulan Ini</option>
              <option value="week">7 Hari Terakhir</option>
              <option value="today">Hari Ini</option>
            </Select>
          </div>
        </div>

        <p className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
          {scopedLogs.length} log · {formatHoursId(grandTotalHours)} jam ·{' '}
          {grandTotalOutput.toLocaleString('id-ID')} output
        </p>
      </div>

      {/* 3-Column Division Workload Comparison Strip */}
      <section aria-label="Perbandingan beban antar bagian" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {divisionComparison.map((item) => (
          <div
            key={item.division.id}
            className="bg-white dark:bg-night-900 border border-slate-200/90 dark:border-slate-800 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-3"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono font-semibold text-brand-700 dark:text-brand-400">
                {item.division.code}
              </span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {item.sharePct}% porsi jam
              </span>
            </div>
            <p className="text-sm font-semibold text-slate-950 dark:text-white leading-snug">
              {item.division.shortName}
            </p>
            <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-brand-gradient rounded-full transition-all duration-300"
                style={{ width: `${item.sharePct}%` }}
              />
            </div>
            <p className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
              {formatHoursId(item.hours)} jam · {item.logsCount} log ·{' '}
              {item.outputs.toLocaleString('id-ID')} output
            </p>
          </div>
        ))}
      </section>

      {/* Table 1: Rekap per Unit Kerja */}
      <section className="bg-white dark:bg-night-900 border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-950 dark:text-white">
            Rekapitulasi per Tim Kerja & Subbagian Tata Usaha
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <th className="py-3 px-4">Unit / Tim Kerja</th>
                <th className="py-3 px-4">Bagian / Subbagian</th>
                <th className="py-3 px-4 text-right w-24">Pegawai</th>
                <th className="py-3 px-4 text-right w-24">Entri Log</th>
                <th className="py-3 px-4 text-right w-28">Total Jam</th>
                <th className="py-3 px-4 text-right w-32">Volume Output</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {unitAggregates.map((row) => (
                <tr key={row.teamId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3.5 px-4 font-medium text-slate-950 dark:text-white">
                    {row.teamName}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                    {getDivisionById(row.divisionId).shortName}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.uniqueEmployeesCount}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.logsCount}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-950 dark:text-white">
                    {formatHoursId(row.totalHours)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-950 dark:text-white">
                    {row.totalOutputVolume.toLocaleString('id-ID')}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-sm font-semibold text-slate-950 dark:text-white">
                <td className="py-3.5 px-4" colSpan={4}>
                  Total Keseluruhan
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                  {scopedLogs.length}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                  {formatHoursId(grandTotalHours)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                  {grandTotalOutput.toLocaleString('id-ID')}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Table 2: Rekap per Pegawai */}
      <section className="bg-white dark:bg-night-900 border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-950 dark:text-white">
            Rekapitulasi Jam & Output per Pegawai
          </h2>
        </div>
        {employeeAggregates.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Belum ada data pegawai pada periode dan struktur unit yang dipilih.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/70 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-4">Nama Pegawai</th>
                  <th className="py-3 px-4">Unit / Tim Kerja</th>
                  <th className="py-3 px-4 text-right w-24">Entri Log</th>
                  <th className="py-3 px-4 text-right w-28">Total Jam</th>
                  <th className="py-3 px-4 text-right w-32">Volume Output</th>
                  <th className="py-3 px-4 text-right w-32">Disetujui</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {employeeAggregates.map((emp) => {
                  const team = getTeamById(emp.teamId);
                  return (
                    <tr
                      key={`${emp.employeeName}-${emp.teamId}`}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-950 dark:text-white">
                          {emp.employeeName}
                        </div>
                        {emp.employeeNip && (
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            NIP {emp.employeeNip}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {team.name}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {emp.logsCount}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-950 dark:text-white">
                        {formatHoursId(emp.totalHours)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-950 dark:text-white">
                        {emp.totalOutputVolume.toLocaleString('id-ID')}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {emp.approvedCount} / {emp.logsCount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-sm font-semibold text-slate-950 dark:text-white">
                  <td className="py-3.5 px-4" colSpan={2}>
                    Total {employeeAggregates.length} Pegawai Tercatat
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    {scopedLogs.length}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    {formatHoursId(grandTotalHours)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    {grandTotalOutput.toLocaleString('id-ID')}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {grandTotalApproved} / {scopedLogs.length}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
