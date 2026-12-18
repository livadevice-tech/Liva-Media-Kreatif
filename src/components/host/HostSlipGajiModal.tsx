import React, { useState } from 'react';
import { 
  X, Printer, Copy, Check, DollarSign, Calendar, Clock, 
  CheckCircle2, XCircle, AlertCircle, Building2, User, CreditCard, Sparkles, FileText
} from 'lucide-react';
import type { HostEmployee } from '../../types';
import type { HostReportRow, HostSalarySettings } from '../../shared/utils/salaryReporting';
import { formatIDR } from '../../shared/utils/currency';
import { generatePayslipPrintHtml } from '../../shared/utils/payslipPrintHtml';

interface HostSlipGajiModalProps {
  isOpen: boolean;
  onClose: () => void;
  host: HostEmployee;
  salaryReport: HostReportRow;
  cutoffLabel: string;
  salarySettings?: HostSalarySettings | null;
}

export default function HostSlipGajiModal({
  isOpen,
  onClose,
  host,
  salaryReport,
  cutoffLabel,
  salarySettings,
}: HostSlipGajiModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const hostAny = host as any;
  const hostType = host.hostType || hostAny.host_type || 'Reguler';
  const employeeId = host.employeeId || hostAny.employee_id || '-';
  const studio = host.studio || hostAny.studio || 'Bandar Lampung';
  const bankName = host.bankName || hostAny.bank_name || '-';
  const bankAccount = host.bankAccount || hostAny.bank_account || '-';

  const isReguler = hostType === 'Reguler';
  const isTanggamus = /tanggamus|talang\s*padang/i.test(String(studio || ''));
  const targetBonusAmount = isTanggamus
    ? (salarySettings?.tanggamusRegulerBonus ?? 250000)
    : (salarySettings?.bandarLampungRegulerBonus ?? 300000);
  const baseCalculated = isReguler
    ? Math.round((salaryReport.basePayRate / salaryReport.requiredWorkingDays) * salaryReport.totalHadir)
    : salaryReport.basePayRate * salaryReport.totalHadir;

  const handlePrint = () => {
    const html = generatePayslipPrintHtml({
      host,
      salaryReport,
      cutoffLabel,
    });
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
    }
  };

  const handleCopySummary = () => {
    const text = `*SLIP PEMBAYARAN GAJI HOST LIVE STREAMING*
PT Liva Media Kreatif
Periode: ${cutoffLabel}

*Data Karyawan:*
• Nama: ${host.name}
• ID Pegawai: ${employeeId}
• Tipe Host: ${hostType}
• Studio: ${studio}
• Brand: ${host.brands?.join(', ') || '-'}

*Rekapitulasi Absensi:*
• Target Hari Kerja: ${salaryReport.requiredWorkingDays} Hari
• Total Hadir: ${salaryReport.totalHadir} Hari
  - Tepat Waktu: ${salaryReport.countTepatWaktu}x
  - Terlambat: ${salaryReport.countTerlambat}x
  - Izin / Sakit: ${salaryReport.countIzin}x
  - Alpa / Mangkir: ${salaryReport.countAlpa}x

*Rincian Penerimaan:*
• Gaji Pokok Kehadiran: ${formatIDR(baseCalculated)}
${salaryReport.totalBackupShiftsAsReguler > 0 ? `• Shift Tambahan / Backup: +${formatIDR(salaryReport.calculatedBackupPay)}\n` : ''}${salaryReport.totalOvertimeHours > 0 ? `• Uang Lembur (${salaryReport.totalOvertimeHours} Jam): +${formatIDR(salaryReport.calculatedOvertimePay)}\n` : ''}${salaryReport.isEligibleForBonus ? `• Bonus Disiplin Kehadiran (100%): +${formatIDR(salaryReport.calculatedBonus)}\n` : ''}------------------------------------------
*TOTAL DITERIMA (TAKE-HOME PAY): ${formatIDR(salaryReport.netSalary)}*
Rekening Tujuan: ${bankName} ${bankAccount}

_Diterbitkan secara digital oleh Sistem Absensi Liva Device_`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-3xl border border-slate-100 shadow-2xl max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden animate-scaleUp text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Modal */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-blue-300 border border-white/15">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black tracking-wide uppercase">Slip Gaji Resmi</h3>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  {host.hostType || 'Reguler'}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 font-medium">
                {cutoffLabel}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer border-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Box Karyawan & Rekening */}
          <div className="bg-[#f8f9fc] rounded-2xl p-4 border border-slate-200/80 space-y-2.5">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-500">Nama Host</span>
              </div>
              <span className="text-xs font-black text-slate-900">{host.name}</span>
            </div>

            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70">
              <span className="text-xs font-bold text-slate-500">ID Pegawai</span>
              <span className="text-xs font-bold font-mono text-slate-800">{employeeId}</span>
            </div>

            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-bold text-slate-500">Studio & Brand</span>
              </div>
              <span className="text-xs font-bold text-slate-800 truncate max-w-[220px]">
                {studio} • {host.brands?.join(', ') || '-'}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-bold text-slate-500">Rekening Tujuan</span>
              </div>
              <div className="text-right">
                <span className="text-xs font-black text-slate-900 block">{bankName}</span>
                <span className="text-[11px] font-mono font-bold text-slate-600 block">{bankAccount}</span>
              </div>
            </div>
          </div>

          {/* Rekapitulasi Absensi */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Rekapitulasi Kehadiran
              </span>
              <span className="text-[11px] font-bold text-slate-600 font-mono">
                {salaryReport.totalHadir} / {salaryReport.requiredWorkingDays} Hari
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="bg-emerald-50 border border-emerald-200/80 rounded-xl p-2.5">
                <span className="text-[10px] font-bold text-emerald-700 block uppercase">Tepat Waktu</span>
                <span className="text-base font-black text-emerald-800 font-mono">{salaryReport.countTepatWaktu}</span>
              </div>
              <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-2.5">
                <span className="text-[10px] font-bold text-amber-700 block uppercase">Terlambat</span>
                <span className="text-base font-black text-amber-800 font-mono">{salaryReport.countTerlambat}</span>
              </div>
              <div className="bg-blue-50 border border-blue-200/80 rounded-xl p-2.5">
                <span className="text-[10px] font-bold text-blue-700 block uppercase">Izin / Sakit</span>
                <span className="text-base font-black text-blue-800 font-mono">{salaryReport.countIzin}</span>
              </div>
              <div className="bg-rose-50 border border-rose-200/80 rounded-xl p-2.5">
                <span className="text-[10px] font-bold text-rose-700 block uppercase">Alpa</span>
                <span className="text-base font-black text-rose-800 font-mono">{salaryReport.countAlpa}</span>
              </div>
            </div>
          </div>

          {/* Rincian Perhitungan Gaji (Sama dengan Detail Payroll Admin) */}
          <div className="space-y-3">
            <div className="border-b border-slate-200 pb-2">
              <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest leading-none">
                Rincian Perhitungan Gaji
              </div>
              <div className="text-xs font-bold text-slate-800 mt-1 flex items-center gap-1.5 flex-wrap">
                <span>{host.name}</span>
                <span className="text-[9px] font-semibold text-slate-500 border border-slate-200 bg-white px-1.5 py-0.5 rounded uppercase">
                  {hostType}
                </span>
                {employeeId && employeeId !== '-' && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-white text-slate-700 border border-slate-200">
                    {employeeId}
                  </span>
                )}
              </div>
            </div>

            {isReguler ? (
              <div className="space-y-3">
                {/* Rumus Gaji Pokok Regulasi */}
                <div className="bg-white border border-slate-200 p-3 rounded-xl space-y-1 shadow-2xs">
                  <div className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                    Rumus Gaji Pokok Regulasi
                  </div>
                  <div className="text-[11px] text-slate-600 italic font-mono leading-snug">
                    (Gaji Pokok Penempatan / Hari Standar Kerja) &times; Kehadiran Host Masuk
                  </div>
                  <div className="pt-1.5 border-t border-slate-100 mt-1.5 font-mono text-[11px] text-slate-700 font-medium">
                    ({formatIDR(salaryReport.basePayRate)} / {salaryReport.requiredWorkingDays} Hari) &times; {salaryReport.totalHadir} Hari
                  </div>
                  <div className="text-sm font-bold font-mono text-slate-900 flex justify-between items-center pt-1">
                    <span>Gaji Pokok:</span>
                    <span>{formatIDR(baseCalculated)}</span>
                  </div>
                </div>

                {/* Syarat Bonus Kehadiran */}
                <div className="border-t border-slate-200 pt-2.5 space-y-2">
                  <div className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                    Syarat Bonus Kehadiran
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-2 text-slate-700">
                      {salaryReport.totalHadir >= salaryReport.requiredWorkingDays ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      )}
                      <span className="font-medium">
                        Kehadiran {salaryReport.totalHadir >= salaryReport.requiredWorkingDays ? 'Penuh' : 'di Bawah Target'} ({salaryReport.totalHadir}/{salaryReport.requiredWorkingDays} Hari)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700">
                      {salaryReport.countTerlambat <= 3 ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      )}
                      <span className="font-medium">
                        Terlambat &le; 3x ({salaryReport.countTerlambat}x)
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-slate-700">
                      {!salaryReport.hasViolations ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      )}
                      <span className="font-medium">
                        {salaryReport.hasViolations ? `Pelanggaran (${salaryReport.violationsCount}x)` : 'Tidak Ada Pelanggaran'}
                      </span>
                    </div>
                  </div>

                  {salaryReport.isEligibleForBonus ? (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs shadow-2xs">
                      <div className="text-emerald-700 font-bold flex justify-between items-center">
                        <span>Bonus +100% Hadir:</span>
                        <span className="font-mono">+{formatIDR(salaryReport.calculatedBonus)}</span>
                      </div>
                      <p className="text-[10.5px] text-emerald-600/90 mt-1">
                        Status: Memenuhi kualifikasi &amp; berhak menerima bonus
                      </p>
                    </div>
                  ) : (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-[11px] text-slate-500">
                      <p className="italic leading-relaxed">
                        *Syarat bonus: Kehadiran penuh, terlambat &le; 3x &amp; tidak ada pelanggaran untuk bonus {formatIDR(targetBonusAmount)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Shift Backup Ekstra */}
                {salaryReport.totalBackupShiftsAsReguler > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs shadow-2xs">
                    <div className="text-amber-800 font-bold flex justify-between items-center">
                      <span>Shift Backup Ekstra ({salaryReport.totalBackupShiftsAsReguler}x):</span>
                      <span className="font-mono">+{formatIDR(salaryReport.calculatedBackupPay)}</span>
                    </div>
                  </div>
                )}

                {/* Lembur (Overtime) dengan Rincian Tanggal & Keterangan */}
                {salaryReport.totalOvertimeHours > 0 && (
                  <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 text-xs space-y-2 shadow-2xs">
                    <div className="text-indigo-800 font-bold flex justify-between items-center">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-indigo-600" />
                        <span>Lembur ({salaryReport.totalOvertimeHours} Jam):</span>
                      </span>
                      <span className="font-mono text-indigo-900 font-bold">
                        +{formatIDR(salaryReport.calculatedOvertimePay)}
                      </span>
                    </div>
                    {salaryReport.overtimeRecords && salaryReport.overtimeRecords.length > 0 && (
                      <div className="space-y-1 pt-2 border-t border-indigo-200/70 text-[11px]">
                        {salaryReport.overtimeRecords.map((ot) => (
                          <div key={ot.id} className="flex justify-between items-center gap-2 text-slate-700">
                            <span className="truncate">
                              &bull; {ot.date ? ot.date.split('T')[0] : ''} ({ot.hours} Jam): {ot.notes || 'Lembur'}
                            </span>
                            <span className="font-mono font-semibold shrink-0">
                              {formatIDR(ot.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="border-t border-slate-200 pt-2.5 flex justify-between items-center text-sm font-bold">
                  <span className="text-slate-800">Estimasi Gaji Bersih:</span>
                  <span className="text-emerald-700 font-mono text-base">
                    {formatIDR(salaryReport.netSalary)}
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Rumus Gaji Backup */}
                <div className="bg-white border border-slate-200 p-3 rounded-xl space-y-1 shadow-2xs">
                  <div className="text-[10px] text-slate-500 font-semibold uppercase tracking-wider">
                    Rumus Gaji Backup
                  </div>
                  <div className="text-[11px] text-slate-600 italic font-mono leading-snug">
                    Siklus Kehadiran Shift &times; Tarif Per Shift
                  </div>
                  <div className="pt-1.5 border-t border-slate-100 mt-1.5 font-mono text-[11px] text-slate-700 font-medium flex justify-between">
                    <span>Detail:</span>
                    <span>{salaryReport.totalHadir} Shift &times; {formatIDR(salaryReport.basePayRate)}</span>
                  </div>
                  <div className="text-sm font-bold font-mono text-slate-900 flex justify-between items-center pt-1">
                    <span>Gaji Pokok:</span>
                    <span>{formatIDR(baseCalculated)}</span>
                  </div>
                </div>

                {/* Lembur (Overtime) */}
                {salaryReport.totalOvertimeHours > 0 && (
                  <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 text-xs space-y-2 shadow-2xs">
                    <div className="text-indigo-800 font-bold flex justify-between items-center">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-indigo-600" />
                        <span>Lembur ({salaryReport.totalOvertimeHours} Jam):</span>
                      </span>
                      <span className="font-mono text-indigo-900 font-bold">
                        +{formatIDR(salaryReport.calculatedOvertimePay)}
                      </span>
                    </div>
                    {salaryReport.overtimeRecords && salaryReport.overtimeRecords.length > 0 && (
                      <div className="space-y-1 pt-2 border-t border-indigo-200/70 text-[11px]">
                        {salaryReport.overtimeRecords.map((ot) => (
                          <div key={ot.id} className="flex justify-between items-center gap-2 text-slate-700">
                            <span className="truncate">
                              &bull; {ot.date ? ot.date.split('T')[0] : ''} ({ot.hours} Jam): {ot.notes || 'Lembur'}
                            </span>
                            <span className="font-mono font-semibold shrink-0">
                              {formatIDR(ot.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="border-t border-slate-200 pt-2.5 flex justify-between items-center text-sm font-bold">
                  <span className="text-slate-800">Estimasi Gaji Bersih:</span>
                  <span className="text-emerald-700 font-mono text-base">
                    {formatIDR(salaryReport.netSalary)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Kotak Total Take Home Pay */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-2xl p-4 text-white shadow-lg shadow-emerald-600/20 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-100 block">
                Total Gaji Bersih (Take Home Pay)
              </span>
              <span className="text-[11px] text-emerald-100/90 font-medium">
                Sesuai akumulasi kehadiran absen
              </span>
            </div>
            <span className="text-xl font-black font-mono tracking-tight">
              {formatIDR(salaryReport.netSalary)}
            </span>
          </div>

          <p className="text-[11px] text-slate-400 text-center italic">
            *Nominal di atas dihitung secara real-time berdasarkan rekapan absen dan jadwal siaran yang tercatat di sistem.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopySummary}
            className="flex-1 py-3 px-3 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-400" />}
            <span>{copied ? 'Tersalin!' : 'Salin Ringkasan'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 py-3 px-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-all shadow-md shadow-blue-600/20 active:scale-95 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Cetak / Unduh PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
