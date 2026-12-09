import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Columns,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  StickyNote,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { Student, UkjColumn, UkjScore, User } from '../../types';
import { ukjService } from '../../services/ukjService';
import {
  extractGradeLevel,
  matchUkjSeedToStudents,
  UkjSeedMatchResult
} from '../../services/ukjInitialExcelSeed';
import {
  downloadUkjExcel,
  downloadUkjPdf,
  downloadUkjWord
} from '../../services/ukjExportService';

interface UkjScoresViewProps {
  user: User;
  students: Student[];
}

const GRADE_TABS: { value: string; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: '7', label: 'Kelas 7' },
  { value: '8', label: 'Kelas 8' },
  { value: '9', label: 'Kelas 9' },
  { value: '10', label: 'Kelas 10' },
  { value: '11', label: 'Kelas 11' },
  { value: '12', label: 'Kelas 12' }
];

function formatScoreDisplay(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '';
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

function getScoreBadgeClass(val: number): string {
  if (val >= 90) return 'text-emerald-800 bg-emerald-50 border-emerald-200';
  if (val >= 80) return 'text-teal-800 bg-teal-50/70 border-teal-200/80';
  if (val >= 70) return 'text-amber-800 bg-amber-50 border-amber-200';
  return 'text-rose-800 bg-rose-50 border-rose-200';
}

export const UkjScoresView: React.FC<UkjScoresViewProps> = ({ user, students }) => {
  // Data state
  const [columns, setColumns] = useState<UkjColumn[]>([]);
  const [scores, setScores] = useState<UkjScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [migrationPending, setMigrationPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Filters
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedHalaqah, setSelectedHalaqah] = useState<string>('all');
  const [scoreFilter, setScoreFilter] = useState<'all' | 'has_score' | 'empty'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline cell editing
  const [editingCell, setEditingCell] = useState<{ studentId: string; columnId: string } | null>(null);
  const [editingValue, setEditingValue] = useState<string>('');
  const [savingCellKey, setSavingCellKey] = useState<string | null>(null);

  // Detail cell modal (edit score + note + delete)
  const [detailModal, setDetailModal] = useState<{
    student: Student;
    column: UkjColumn;
    scoreInput: string;
    noteInput: string;
  } | null>(null);
  const [savingDetail, setSavingDetail] = useState(false);

  // Column manager modal
  const [showColumnModal, setShowColumnModal] = useState(false);
  const [newColLabel, setNewColLabel] = useState('');
  const [renamingColId, setRenamingColId] = useState<string | null>(null);
  const [renamingColLabel, setRenamingColLabel] = useState('');
  const [busyColumnAction, setBusyColumnAction] = useState(false);

  // Import Excel seed modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importMatches, setImportMatches] = useState<UkjSeedMatchResult[]>([]);
  const [importOverrides, setImportOverrides] = useState<Record<string, string>>({});
  const [importGradeFilter, setImportGradeFilter] = useState<string>('all');
  const [importStatusFilter, setImportStatusFilter] = useState<'all' | 'matched' | 'fuzzy' | 'unmatched'>('all');
  const [importing, setImporting] = useState(false);

  // Export dropdown
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const showToastMessage = (type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast(prev => (prev?.text === text ? null : prev));
    }, 3500);
  };

  const loadMatrix = async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await ukjService.getMatrix(user);
    if (res.success) {
      setMigrationPending(false);
      setColumns([...res.columns].sort((a, b) => a.sortOrder - b.sortOrder));
      setScores(res.scores);
    } else {
      setMigrationPending(Boolean(res.migrationPending));
      setErrorMsg(res.message || 'Gagal memuat data Nilai UKJ.');
    }
    setLoading(false);
  };

  const isAdmin = user?.role === 'admin';
  const isTeacher = user?.role === 'teacher';

  useEffect(() => {
    if (isAdmin || isTeacher) {
      loadMatrix();
    }
  }, [user?.id, user?.role]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Guard Admin & Guru Halaqah Only
  if (!isAdmin && !isTeacher) {
    return (
      <div className="bg-white rounded-3xl border border-rose-100 p-8 text-center max-w-lg mx-auto mt-10 shadow-sm">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
          <AlertCircle size={28} />
        </div>
        <h2 className="text-lg font-extrabold text-slate-800">Akses Terbatas</h2>
        <p className="text-sm text-slate-500 mt-1">
          Modul Data Nilai UKJ hanya dapat diakses oleh Administrator dan Guru Halaqah.
        </p>
      </div>
    );
  }

  // Scope santri: Guru Halaqah hanya melihat santri binaannya sendiri
  const scopedStudents = useMemo(() => {
    if (isTeacher) {
      return students.filter(s => s.teacherId === user.id);
    }
    return students;
  }, [students, isTeacher, user?.id]);

  // Lookup maps
  const scoreLookup = useMemo(() => {
    const map = new Map<string, UkjScore>();
    for (const sc of scores) {
      map.set(`${sc.studentId}_${sc.columnId}`, sc);
    }
    return map;
  }, [scores]);

  const columnScoreCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const sc of scores) {
      counts.set(sc.columnId, (counts.get(sc.columnId) || 0) + 1);
    }
    return counts;
  }, [scores]);

  // Distinct classes & halaqah from SITA students
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    scopedStudents.forEach(s => {
      if (!s.class) return;
      if (selectedGrade !== 'all' && extractGradeLevel(s.class) !== selectedGrade) return;
      set.add(s.class);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [scopedStudents, selectedGrade]);

  const availableHalaqahs = useMemo(() => {
    const set = new Set<string>();
    scopedStudents.forEach(s => {
      if (s.halaqah) set.add(s.halaqah);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [scopedStudents]);

  // Reset specific class if grade changes and class no longer fits
  useEffect(() => {
    if (selectedClass !== 'all' && !availableClasses.includes(selectedClass)) {
      setSelectedClass('all');
    }
  }, [selectedGrade, availableClasses, selectedClass]);

  // Precompute student stats
  const studentStatsMap = useMemo(() => {
    const map = new Map<string, { juzCount: number; average: number | null }>();
    for (const st of scopedStudents) {
      let sum = 0;
      let count = 0;
      for (const col of columns) {
        const sc = scoreLookup.get(`${st.id}_${col.id}`);
        if (sc && !Number.isNaN(Number(sc.score))) {
          sum += Number(sc.score);
          count++;
        }
      }
      map.set(st.id, {
        juzCount: count,
        average: count > 0 ? sum / count : null
      });
    }
    return map;
  }, [scopedStudents, columns, scoreLookup]);

  // Filtered & sorted students (always follows live SITA students)
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedStudents
      .filter(st => {
        if (selectedGrade !== 'all' && extractGradeLevel(st.class) !== selectedGrade) return false;
        if (selectedClass !== 'all' && st.class !== selectedClass) return false;
        if (selectedHalaqah !== 'all' && st.halaqah !== selectedHalaqah) return false;
        if (scoreFilter !== 'all') {
          const stats = studentStatsMap.get(st.id);
          const hasAny = (stats?.juzCount || 0) > 0;
          if (scoreFilter === 'has_score' && !hasAny) return false;
          if (scoreFilter === 'empty' && hasAny) return false;
        }
        if (q) {
          const hay = `${st.name} ${st.nis || ''} ${st.class || ''} ${st.halaqah || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const gradeA = Number(extractGradeLevel(a.class)) || 99;
        const gradeB = Number(extractGradeLevel(b.class)) || 99;
        if (gradeA !== gradeB) return gradeA - gradeB;
        const clsCmp = (a.class || '').localeCompare(b.class || '', 'id', { numeric: true });
        if (clsCmp !== 0) return clsCmp;
        return a.name.localeCompare(b.name, 'id');
      });
  }, [scopedStudents, selectedGrade, selectedClass, selectedHalaqah, scoreFilter, searchQuery, studentStatsMap]);

  // Summary cards for current filter
  const summaryStats = useMemo(() => {
    let withScores = 0;
    let avgSum = 0;
    let totalScoreCells = 0;
    for (const st of filteredStudents) {
      const stats = studentStatsMap.get(st.id);
      if (stats && stats.juzCount > 0 && stats.average !== null) {
        withScores++;
        avgSum += stats.average;
        totalScoreCells += stats.juzCount;
      }
    }
    return {
      totalStudents: filteredStudents.length,
      withScores,
      withoutScores: filteredStudents.length - withScores,
      overallAvg: withScores > 0 ? avgSum / withScores : null,
      totalScoreCells
    };
  }, [filteredStudents, studentStatsMap]);

  const currentFilterLabel = useMemo(() => {
    const parts: string[] = [];
    if (selectedClass !== 'all') parts.push(`Kelas ${selectedClass}`);
    else if (selectedGrade !== 'all') parts.push(`Kelas ${selectedGrade}`);
    else parts.push('Semua Kelas');
    if (selectedHalaqah !== 'all') parts.push(selectedHalaqah);
    if (scoreFilter === 'has_score') parts.push('Sudah Ada Nilai');
    if (scoreFilter === 'empty') parts.push('Belum Ada Nilai');
    return parts.join(' - ');
  }, [selectedGrade, selectedClass, selectedHalaqah, scoreFilter]);

  // Inline score save
  const startInlineEdit = (studentId: string, columnId: string) => {
    const existing = scoreLookup.get(`${studentId}_${columnId}`);
    setEditingCell({ studentId, columnId });
    setEditingValue(existing ? formatScoreDisplay(existing.score) : '');
  };

  const commitInlineEdit = async () => {
    if (!editingCell) return;
    const { studentId, columnId } = editingCell;
    const key = `${studentId}_${columnId}`;
    const existing = scoreLookup.get(key);
    const trimmed = editingValue.trim().replace(',', '.');

    setEditingCell(null);

    // No change check
    const existingStr = existing ? formatScoreDisplay(existing.score) : '';
    if (trimmed === existingStr) return;

    let numericVal: number | null = null;
    if (trimmed !== '') {
      const parsed = Number(trimmed);
      if (Number.isNaN(parsed) || parsed < 0 || parsed > 100) {
        showToastMessage('error', 'Nilai UKJ harus berupa angka antara 0 sampai 100.');
        return;
      }
      numericVal = Math.round(parsed * 100) / 100;
    }

    setSavingCellKey(key);
    const res = await ukjService.upsertScore(user, {
      studentId,
      columnId,
      score: numericVal,
      note: numericVal === null ? null : existing?.note ?? null
    });
    setSavingCellKey(null);

    if (!res.success) {
      showToastMessage('error', res.message || 'Gagal menyimpan nilai.');
      return;
    }

    if (res.deleted || numericVal === null) {
      setScores(prev => prev.filter(s => !(s.studentId === studentId && s.columnId === columnId)));
      showToastMessage('success', 'Nilai berhasil dihapus.');
    } else if (res.score) {
      setScores(prev => {
        const idx = prev.findIndex(s => s.studentId === studentId && s.columnId === columnId);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = res.score!;
          return next;
        }
        return [...prev, res.score!];
      });
    }
  };

  // Detail modal save / delete
  const openDetailModal = (student: Student, column: UkjColumn) => {
    const existing = scoreLookup.get(`${student.id}_${column.id}`);
    setDetailModal({
      student,
      column,
      scoreInput: existing ? formatScoreDisplay(existing.score) : '',
      noteInput: existing?.note || ''
    });
  };

  const handleSaveDetailModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailModal) return;
    const trimmed = detailModal.scoreInput.trim().replace(',', '.');
    let numericVal: number | null = null;
    if (trimmed !== '') {
      const parsed = Number(trimmed);
      if (Number.isNaN(parsed) || parsed < 0 || parsed > 100) {
        showToastMessage('error', 'Nilai harus berupa angka 0–100.');
        return;
      }
      numericVal = Math.round(parsed * 100) / 100;
    }

    setSavingDetail(true);
    const res = await ukjService.upsertScore(user, {
      studentId: detailModal.student.id,
      columnId: detailModal.column.id,
      score: numericVal,
      note: detailModal.noteInput.trim() || null
    });
    setSavingDetail(false);

    if (!res.success) {
      showToastMessage('error', res.message || 'Gagal menyimpan nilai.');
      return;
    }

    const { student, column } = detailModal;
    if (res.deleted || numericVal === null) {
      setScores(prev => prev.filter(s => !(s.studentId === student.id && s.columnId === column.id)));
      showToastMessage('success', `Nilai ${column.label} untuk ${student.name} dihapus.`);
    } else if (res.score) {
      setScores(prev => {
        const idx = prev.findIndex(s => s.studentId === student.id && s.columnId === column.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = res.score!;
          return next;
        }
        return [...prev, res.score!];
      });
      showToastMessage('success', `Nilai ${column.label} untuk ${student.name} disimpan.`);
    }
    setDetailModal(null);
  };

  const handleDeleteFromDetailModal = async () => {
    if (!detailModal) return;
    setSavingDetail(true);
    const res = await ukjService.upsertScore(user, {
      studentId: detailModal.student.id,
      columnId: detailModal.column.id,
      score: null,
      note: null
    });
    setSavingDetail(false);
    if (!res.success) {
      showToastMessage('error', res.message || 'Gagal menghapus nilai.');
      return;
    }
    setScores(prev =>
      prev.filter(s => !(s.studentId === detailModal.student.id && s.columnId === detailModal.column.id))
    );
    showToastMessage('success', `Nilai ${detailModal.column.label} dihapus.`);
    setDetailModal(null);
  };

  // Column management handlers
  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = newColLabel.trim();
    if (!label) return;
    setBusyColumnAction(true);
    const res = await ukjService.upsertColumn(user, { label });
    setBusyColumnAction(false);
    if (!res.success || !res.column) {
      showToastMessage('error', res.message || 'Gagal menambahkan kolom.');
      return;
    }
    setColumns(prev => [...prev, res.column!].sort((a, b) => a.sortOrder - b.sortOrder));
    setNewColLabel('');
    showToastMessage('success', `Kolom "${res.column.label}" berhasil ditambahkan.`);
  };

  const handleSaveRenameColumn = async (col: UkjColumn) => {
    const label = renamingColLabel.trim();
    if (!label || label === col.label) {
      setRenamingColId(null);
      return;
    }
    setBusyColumnAction(true);
    const res = await ukjService.upsertColumn(user, {
      columnId: col.id,
      label,
      sortOrder: col.sortOrder
    });
    setBusyColumnAction(false);
    if (!res.success || !res.column) {
      showToastMessage('error', res.message || 'Gagal mengubah nama kolom.');
      return;
    }
    setColumns(prev => prev.map(c => (c.id === col.id ? res.column! : c)));
    setRenamingColId(null);
    showToastMessage('success', `Kolom diubah menjadi "${res.column.label}".`);
  };

  const handleMoveColumn = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= columns.length) return;
    const reordered = [...columns];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const updatedWithOrder = reordered.map((c, idx) => ({ ...c, sortOrder: idx + 1 }));

    setColumns(updatedWithOrder);
    setBusyColumnAction(true);
    const res = await ukjService.reorderColumns(
      user,
      updatedWithOrder.map(c => c.id)
    );
    setBusyColumnAction(false);
    if (!res.success) {
      showToastMessage('error', res.message || 'Gagal menyimpan urutan kolom.');
      loadMatrix();
    }
  };

  const handleDeleteColumn = async (col: UkjColumn) => {
    const count = columnScoreCounts.get(col.id) || 0;
    const confirmText =
      count > 0
        ? `Hapus kolom "${col.label}"? Terdapat ${count} nilai santri pada kolom ini yang juga akan ikut terhapus permanen.`
        : `Hapus kolom "${col.label}"?`;
    if (!window.confirm(confirmText)) return;

    setBusyColumnAction(true);
    const res = await ukjService.deleteColumn(user, col.id);
    setBusyColumnAction(false);
    if (!res.success) {
      showToastMessage('error', res.message || 'Gagal menghapus kolom.');
      return;
    }
    setColumns(prev => prev.filter(c => c.id !== col.id));
    setScores(prev => prev.filter(s => s.columnId !== col.id));
    showToastMessage('success', `Kolom "${col.label}" berhasil dihapus.`);
  };

  // Import Excel Seed modal handlers
  const openImportModal = () => {
    const results = matchUkjSeedToStudents(students);
    const initialOverrides: Record<string, string> = {};
    results.forEach((r, idx) => {
      const key = `${r.seedRow.sheetGrade}_${idx}`;
      initialOverrides[key] = r.matchedStudent?.id || '';
    });
    setImportMatches(results);
    setImportOverrides(initialOverrides);
    setImportGradeFilter('all');
    setImportStatusFilter('all');
    setShowImportModal(true);
  };

  const importSummary = useMemo(() => {
    let exact = 0;
    let fuzzy = 0;
    let unmatched = 0;
    let selectedStudents = 0;
    let totalScoreItems = 0;

    importMatches.forEach((m, idx) => {
      if (m.matchType === 'exact') exact++;
      else if (m.matchType === 'fuzzy') fuzzy++;
      else unmatched++;

      const key = `${m.seedRow.sheetGrade}_${idx}`;
      const chosenId = importOverrides[key];
      if (chosenId) {
        selectedStudents++;
        totalScoreItems += m.seedRow.scores.length;
      }
    });
    return { total: importMatches.length, exact, fuzzy, unmatched, selectedStudents, totalScoreItems };
  }, [importMatches, importOverrides]);

  const sortedStudentsForDropdown = useMemo(
    () =>
      [...students].sort((a, b) => {
        const clsCmp = (a.class || '').localeCompare(b.class || '', 'id', { numeric: true });
        if (clsCmp !== 0) return clsCmp;
        return a.name.localeCompare(b.name, 'id');
      }),
    [students]
  );

  const handleRunBulkImport = async () => {
    if (importSummary.totalScoreItems === 0) {
      showToastMessage('error', 'Belum ada santri yang dicocokkan untuk diimpor.');
      return;
    }
    if (
      !window.confirm(
        `Impor ${importSummary.totalScoreItems} nilai UKJ untuk ${importSummary.selectedStudents} santri ke database? Nilai yang sudah ada pada sel yang sama akan diperbarui.`
      )
    ) {
      return;
    }

    setImporting(true);
    try {
      // 1. Ensure all needed column labels exist in DB
      const colByNormLabel = new Map<string, UkjColumn>();
      columns.forEach(c => colByNormLabel.set(c.label.trim().toLowerCase(), c));

      const neededLabels = new Set<string>();
      importMatches.forEach((m, idx) => {
        const key = `${m.seedRow.sheetGrade}_${idx}`;
        if (!importOverrides[key]) return;
        m.seedRow.scores.forEach(sc => neededLabels.add(sc.juzLabel.trim()));
      });

      const currentCols = [...columns];
      for (const lbl of neededLabels) {
        const norm = lbl.toLowerCase();
        if (!colByNormLabel.has(norm)) {
          const createRes = await ukjService.upsertColumn(user, { label: lbl });
          if (createRes.success && createRes.column) {
            colByNormLabel.set(norm, createRes.column);
            currentCols.push(createRes.column);
          }
        }
      }

      // 2. Build deduplicated bulk items (last wins if duplicate student+column)
      const dedupMap = new Map<
        string,
        { studentId: string; columnId: string; score: number; note?: string | null }
      >();

      importMatches.forEach((m, idx) => {
        const key = `${m.seedRow.sheetGrade}_${idx}`;
        const studentId = importOverrides[key];
        if (!studentId) return;
        m.seedRow.scores.forEach(sc => {
          const col = colByNormLabel.get(sc.juzLabel.trim().toLowerCase());
          if (!col) return;
          dedupMap.set(`${studentId}_${col.id}`, {
            studentId,
            columnId: col.id,
            score: sc.score,
            note: sc.note || null
          });
        });
      });

      const payload = Array.from(dedupMap.values());
      const res = await ukjService.bulkImportScores(user, payload);
      if (!res.success) {
        showToastMessage('error', res.message || 'Gagal mengimpor data UKJ.');
        setImporting(false);
        return;
      }

      showToastMessage(
        'success',
        `Berhasil mengimpor ${res.upsertedCount ?? payload.length} nilai UKJ ke database.`
      );
      setShowImportModal(false);
      await loadMatrix();
    } catch (err: any) {
      showToastMessage('error', err?.message || 'Terjadi kesalahan saat impor.');
    } finally {
      setImporting(false);
    }
  };

  // Export handlers
  const handleExport = async (format: 'pdf' | 'word' | 'excel') => {
    setShowExportMenu(false);
    setExporting(format);
    try {
      const params = {
        filterLabel: currentFilterLabel,
        students: filteredStudents,
        columns,
        scoreLookup
      };
      if (format === 'excel') {
        downloadUkjExcel(params);
      } else if (format === 'word') {
        await downloadUkjWord(params);
      } else {
        await downloadUkjPdf(params);
      }
      showToastMessage('success', `File ${format.toUpperCase()} Data Nilai UKJ berhasil diunduh.`);
    } catch (err: any) {
      showToastMessage('error', `Gagal mengekspor ${format.toUpperCase()}: ${err?.message || 'Error'}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold flex items-center gap-2 animate-fade-in ${
            toast.type === 'success'
              ? 'bg-emerald-600 text-white border-emerald-500'
              : 'bg-rose-600 text-white border-rose-500'
          }`}
        >
          {toast.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 md:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-md shadow-emerald-600/20 shrink-0">
              <FileSpreadsheet size={24} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl md:text-2xl font-extrabold text-slate-800 tracking-tight">
                  Data Nilai UKJ
                </h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <ShieldCheck size={12} /> {isAdmin ? 'Khusus Admin' : 'Santri Binaan Anda • Lihat Saja'}
                </span>
              </div>
              <p className="text-xs md:text-sm text-slate-500 mt-0.5">
                {isAdmin
                  ? 'Ujian Kenaikan Juz — Daftar santri otomatis mengikuti Data Master SITA. Klik sel untuk mengubah nilai secara langsung.'
                  : 'Ujian Kenaikan Juz — Menampilkan data nilai UKJ khusus santri binaan halaqah Anda (mode lihat saja).'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setShowColumnModal(true)}
                  disabled={migrationPending || loading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors disabled:opacity-50"
                >
                  <Columns size={15} />
                  <span>Kelola Kolom ({columns.length})</span>
                </button>

                <button
                  type="button"
                  onClick={openImportModal}
                  disabled={migrationPending || loading}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors disabled:opacity-50"
                >
                  <Upload size={15} />
                  <span>Impor Data Excel Awal</span>
                </button>

                {/* Export Dropdown */}
                <div className="relative" ref={exportMenuRef}>
                  <button
                    type="button"
                    onClick={() => setShowExportMenu(prev => !prev)}
                    disabled={migrationPending || loading || exporting !== null}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/20 transition-colors disabled:opacity-50"
                  >
                    {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                    <span>Unduh</span>
                  </button>
                  {showExportMenu && (
                    <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-40 animate-fade-in">
                      <button
                        type="button"
                        onClick={() => handleExport('pdf')}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2.5"
                      >
                        <FileText size={15} className="text-rose-500" />
                        <span>PDF (Siap Cetak)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport('word')}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2.5"
                      >
                        <FileText size={15} className="text-blue-600" />
                        <span>Word (.doc) + Logo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport('excel')}
                        className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2.5"
                      >
                        <FileSpreadsheet size={15} className="text-emerald-600" />
                        <span>Excel (.xls)</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            <button
              type="button"
              onClick={loadMatrix}
              disabled={loading}
              title="Muat ulang data"
              className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 transition-colors disabled:opacity-50"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
      </div>

      {/* Migration Pending / Error Banner */}
      {migrationPending && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3">
          <AlertCircle className="text-amber-600 shrink-0 mt-0.5" size={20} />
          <div className="text-xs md:text-sm text-amber-900 space-y-1">
            <p className="font-extrabold">Skema Database Data Nilai UKJ Belum Diaktifkan</p>
            <p>
              Silakan jalankan file <code className="px-1.5 py-0.5 bg-amber-100 rounded font-mono text-xs">supabase_ukj_migration.sql</code> di Supabase SQL Editor, lalu klik tombol <strong>Muat Ulang</strong> di atas.
            </p>
          </div>
        </div>
      )}

      {errorMsg && !migrationPending && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center gap-3 text-xs md:text-sm text-rose-800 font-medium">
          <AlertCircle className="text-rose-500 shrink-0" size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Santri Ditampilkan</p>
          <p className="text-2xl font-extrabold text-slate-800 mt-1">{summaryStats.totalStudents}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{currentFilterLabel}</p>
        </div>
        <div className="bg-white rounded-2xl border border-emerald-100 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Sudah Ada Nilai UKJ</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{summaryStats.withScores}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">{summaryStats.totalScoreCells} total nilai juz terisi</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Belum Ada Nilai</p>
          <p className="text-2xl font-extrabold text-slate-700 mt-1">{summaryStats.withoutScores}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Santri aktif SITA</p>
        </div>
        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-2xl border border-emerald-200/80 p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Rata-rata UKJ</p>
          <p className="text-2xl font-extrabold text-emerald-800 mt-1">
            {summaryStats.overallAvg !== null ? summaryStats.overallAvg.toFixed(2) : '-'}
          </p>
          <p className="text-[11px] text-emerald-700/80 mt-0.5">Hanya dari nilai terisi</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-4 shadow-sm space-y-3">
        {/* Grade Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {GRADE_TABS.map(tab => {
            const active = selectedGrade === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setSelectedGrade(tab.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Sub-filters & Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari nama santri / NIS..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
            />
          </div>

          <select
            value={selectedClass}
            onChange={e => setSelectedClass(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
          >
            <option value="all">Semua Kelas Spesifik</option>
            {availableClasses.map(cls => (
              <option key={cls} value={cls}>
                Kelas {cls}
              </option>
            ))}
          </select>

          <select
            value={selectedHalaqah}
            onChange={e => setSelectedHalaqah(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
          >
            <option value="all">Semua Halaqah</option>
            {availableHalaqahs.map(hal => (
              <option key={hal} value={hal}>
                {hal}
              </option>
            ))}
          </select>

          <select
            value={scoreFilter}
            onChange={e => setScoreFilter(e.target.value as any)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
          >
            <option value="all">Status: Semua Santri</option>
            <option value="has_score">Sudah Ada Nilai UKJ</option>
            <option value="empty">Belum Ada Nilai UKJ</option>
          </select>
        </div>
      </div>

      {/* Spreadsheet Matrix Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50/80 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>
            {isAdmin ? (
              <>
                💡 <strong>Tips:</strong> Klik sel untuk input/edit cepat (kosongkan lalu Enter untuk hapus). Klik kanan sel (atau ikon catatan) untuk menambah catatan/hapus.
              </>
            ) : (
              <>
                👁️ <strong>Mode Lihat Saja:</strong> Menampilkan nilai UKJ khusus santri binaan halaqah Anda.
              </>
            )}
          </span>
          <span className="font-semibold text-slate-600">
            {filteredStudents.length} santri &times; {columns.length} kolom
          </span>
        </div>

        {loading ? (
          <div className="p-12 flex flex-col items-center justify-center text-slate-500 gap-2">
            <Loader2 size={28} className="animate-spin text-emerald-600" />
            <p className="text-xs font-semibold">Memuat matriks Data Nilai UKJ...</p>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[65vh]">
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 z-20 bg-slate-100 text-slate-700 shadow-sm">
                <tr>
                  <th className="sticky left-0 z-30 bg-slate-100 border-b border-r border-slate-200 px-2.5 py-3 text-center font-extrabold w-10 min-w-[40px]">
                    No
                  </th>
                  <th className="sticky left-[40px] z-30 bg-slate-100 border-b border-r border-slate-200 px-3 py-3 text-left font-extrabold min-w-[220px] max-w-[260px]">
                    Nama Santri
                  </th>
                  {columns.map(col => (
                    <th
                      key={col.id}
                      className="border-b border-r border-slate-200 px-2 py-3 text-center font-extrabold min-w-[66px] whitespace-nowrap"
                    >
                      {col.label}
                    </th>
                  ))}
                  <th className="sticky right-[74px] z-30 bg-slate-100 border-b border-l border-r border-slate-200 px-2 py-3 text-center font-extrabold min-w-[58px] w-[58px]">
                    Juz
                  </th>
                  <th className="sticky right-0 z-30 bg-emerald-50 text-emerald-900 border-b border-slate-200 px-2 py-3 text-center font-extrabold min-w-[74px] w-[74px]">
                    Rata-rata
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={columns.length + 4}
                      className="py-12 text-center text-slate-400 text-sm font-medium"
                    >
                      Tidak ada santri yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((st, idx) => {
                    const stats = studentStatsMap.get(st.id) || { juzCount: 0, average: null };
                    return (
                      <tr key={st.id} className="hover:bg-emerald-50/30 transition-colors group">
                        <td className="sticky left-0 z-10 bg-white group-hover:bg-emerald-50/40 border-r border-slate-200 px-2 py-2 text-center font-semibold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="sticky left-[40px] z-10 bg-white group-hover:bg-emerald-50/40 border-r border-slate-200 px-3 py-2">
                          <div className="font-bold text-slate-800 leading-tight truncate max-w-[230px]" title={st.name}>
                            {st.name}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                            <span className="font-semibold text-slate-500">{st.class || '-'}</span>
                            <span>&bull;</span>
                            <span className="truncate">{st.halaqah || '-'}</span>
                            {st.nis && (
                              <>
                                <span>&bull;</span>
                                <span>NIS {st.nis}</span>
                              </>
                            )}
                          </div>
                        </td>

                        {columns.map(col => {
                          const key = `${st.id}_${col.id}`;
                          const sc = scoreLookup.get(key);
                          const isEditing =
                            editingCell?.studentId === st.id && editingCell?.columnId === col.id;
                          const isSaving = savingCellKey === key;

                          return (
                            <td
                              key={col.id}
                              onClick={() => {
                                if (isAdmin && !migrationPending && !isEditing && !isSaving) {
                                  startInlineEdit(st.id, col.id);
                                }
                              }}
                              onContextMenu={e => {
                                if (!isAdmin) return;
                                e.preventDefault();
                                if (!migrationPending) openDetailModal(st, col);
                              }}
                              title={
                                sc?.note
                                  ? `Nilai: ${formatScoreDisplay(sc.score)} | Catatan: ${sc.note}${isAdmin ? ' (Klik kanan untuk detail)' : ''}`
                                  : isAdmin
                                    ? 'Klik untuk isi/edit nilai, klik kanan untuk catatan/hapus'
                                    : sc
                                      ? `Nilai ${col.label}: ${formatScoreDisplay(sc.score)}`
                                      : 'Belum ada nilai'
                              }
                              className={`border-r border-slate-100 p-1 text-center relative select-none ${isAdmin ? 'cursor-pointer' : 'cursor-default'}`}
                            >
                              {isAdmin && isEditing ? (
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  autoFocus
                                  value={editingValue}
                                  onChange={e => setEditingValue(e.target.value)}
                                  onBlur={commitInlineEdit}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      e.currentTarget.blur();
                                    } else if (e.key === 'Escape') {
                                      setEditingCell(null);
                                    }
                                  }}
                                  className="w-14 px-1.5 py-1 text-center text-xs font-bold bg-white border-2 border-emerald-500 rounded-lg outline-none shadow-sm"
                                />
                              ) : isSaving ? (
                                <div className="flex items-center justify-center py-1">
                                  <Loader2 size={13} className="animate-spin text-emerald-600" />
                                </div>
                              ) : sc ? (
                                <div className="relative inline-flex items-center justify-center">
                                  <span
                                    className={`inline-block min-w-[38px] px-1.5 py-1 rounded-lg border text-xs font-bold ${getScoreBadgeClass(
                                      sc.score
                                    )}`}
                                  >
                                    {formatScoreDisplay(sc.score)}
                                  </span>
                                  {sc.note && (
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        if (isAdmin) openDetailModal(st, col);
                                      }}
                                      title={`Catatan: ${sc.note}`}
                                      className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-white ${isAdmin ? 'cursor-pointer' : 'cursor-default'}`}
                                    />
                                  )}
                                </div>
                              ) : (
                                <div className={`h-7 rounded-lg ${isAdmin ? 'hover:bg-slate-100/80 transition-colors' : ''}`} />
                              )}
                            </td>
                          );
                        })}

                        <td className="sticky right-[74px] z-10 bg-white group-hover:bg-emerald-50/40 border-l border-r border-slate-200 px-2 py-2 text-center font-bold text-slate-700">
                          {stats.juzCount}
                        </td>
                        <td className="sticky right-0 z-10 bg-emerald-50/80 border-slate-200 px-2 py-2 text-center font-extrabold text-emerald-800">
                          {stats.average !== null ? stats.average.toFixed(2) : '-'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ==================== MODAL 1: KELOLA KOLOM ==================== */}
      {showColumnModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[88vh] flex flex-col border border-slate-200 animate-fade-in">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                  <Columns size={18} className="text-emerald-600" />
                  Kelola Kolom Nilai UKJ
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tambah, ubah nama, atur urutan, atau hapus kolom Juz.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowColumnModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            {/* Add new column form */}
            <form onSubmit={handleAddColumn} className="px-6 py-3.5 bg-slate-50 border-b border-slate-100 flex gap-2">
              <input
                type="text"
                value={newColLabel}
                onChange={e => setNewColLabel(e.target.value)}
                placeholder="Nama kolom baru (misal: Juz 16 atau Juz 23)"
                className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:border-emerald-500 outline-none"
              />
              <button
                type="submit"
                disabled={busyColumnAction || !newColLabel.trim()}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
              >
                <Plus size={14} /> Tambah
              </button>
            </form>

            {/* Column list */}
            <div className="flex-1 overflow-y-auto px-6 py-3 divide-y divide-slate-100">
              {columns.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">Belum ada kolom.</p>
              ) : (
                columns.map((col, idx) => {
                  const scoreCount = columnScoreCounts.get(col.id) || 0;
                  const isRenaming = renamingColId === col.id;
                  return (
                    <div key={col.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-500 text-[11px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        {isRenaming ? (
                          <div className="flex items-center gap-1.5 flex-1">
                            <input
                              type="text"
                              autoFocus
                              value={renamingColLabel}
                              onChange={e => setRenamingColLabel(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') handleSaveRenameColumn(col);
                                if (e.key === 'Escape') setRenamingColId(null);
                              }}
                              className="flex-1 px-2.5 py-1 text-xs border border-emerald-500 rounded-lg outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveRenameColumn(col)}
                              disabled={busyColumnAction}
                              className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                              <Check size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingColId(null)}
                              className="p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-bold text-slate-800 truncate">{col.label}</span>
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-semibold shrink-0">
                              {scoreCount} nilai
                            </span>
                          </div>
                        )}
                      </div>

                      {!isRenaming && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMoveColumn(idx, -1)}
                            disabled={idx === 0 || busyColumnAction}
                            title="Geser ke atas"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          >
                            <ArrowUp size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveColumn(idx, 1)}
                            disabled={idx === columns.length - 1 || busyColumnAction}
                            title="Geser ke bawah"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                          >
                            <ArrowDown size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingColId(col.id);
                              setRenamingColLabel(col.label);
                            }}
                            disabled={busyColumnAction}
                            title="Ubah nama kolom"
                            className="p-1.5 rounded-lg text-blue-600 hover:bg-blue-50"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteColumn(col)}
                            disabled={busyColumnAction}
                            title="Hapus kolom"
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setShowColumnModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: EDIT DETAIL SEL (NILAI & CATATAN) ==================== */}
      {detailModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full border border-slate-200 animate-fade-in overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                  <StickyNote size={17} className="text-emerald-600" />
                  Detail Nilai — {detailModal.column.label}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {detailModal.student.name} ({detailModal.student.class})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailModal(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveDetailModal} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  Nilai UKJ (0 – 100)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={detailModal.scoreInput}
                  onChange={e => setDetailModal({ ...detailModal, scoreInput: e.target.value })}
                  placeholder="Contoh: 88"
                  className="w-full px-3.5 py-2.5 text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Kosongkan kolom nilai jika ingin menghapus nilai pada sel ini.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  Catatan (Opsional)
                </label>
                <textarea
                  rows={3}
                  value={detailModal.noteInput}
                  onChange={e => setDetailModal({ ...detailModal, noteInput: e.target.value })}
                  placeholder="Misal: Nilai awal Excel: 81/88, atau catatan remedial..."
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleDeleteFromDetailModal}
                  disabled={savingDetail}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 disabled:opacity-50"
                >
                  <Trash2 size={14} /> Hapus Nilai
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDetailModal(null)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingDetail}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                  >
                    {savingDetail && <Loader2 size={14} className="animate-spin" />}
                    <span>Simpan</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: IMPOR DATA EXCEL AWAL ==================== */}
      {showImportModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col border border-slate-200 animate-fade-in">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-800 flex items-center gap-2">
                  <Upload size={18} className="text-amber-600" />
                  Pratinjau Impor Data Nilai UKJ (Excel Awal)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nama santri dari 6 sheet Excel dicocokkan ke Data Master SITA. Anda dapat memverifikasi atau mengganti target santri sebelum menyimpan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            {/* Summary badges */}
            <div className="px-6 py-3 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
                  Total Baris Excel: {importSummary.total}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                  Cocok Otomatis: {importSummary.exact}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                  Cocok Mirip (Cek): {importSummary.fuzzy}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
                  Belum Cocok: {importSummary.unmatched}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={importGradeFilter}
                  onChange={e => setImportGradeFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none"
                >
                  <option value="all">Semua Sheet</option>
                  {['7', '8', '9', '10', '11', '12'].map(g => (
                    <option key={g} value={g}>
                      Sheet Kelas {g}
                    </option>
                  ))}
                </select>
                <select
                  value={importStatusFilter}
                  onChange={e => setImportStatusFilter(e.target.value as any)}
                  className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-xl outline-none"
                >
                  <option value="all">Semua Status</option>
                  <option value="matched">Cocok Otomatis</option>
                  <option value="fuzzy">Perlu Cek (Mirip)</option>
                  <option value="unmatched">Belum Cocok</option>
                </select>
              </div>
            </div>

            {/* Matching table */}
            <div className="flex-1 overflow-y-auto px-6 py-3">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-white border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-2 text-left font-bold w-16">Sheet</th>
                    <th className="py-2 px-2 text-left font-bold">Nama di Excel</th>
                    <th className="py-2 px-2 text-center font-bold w-20">Status</th>
                    <th className="py-2 px-2 text-left font-bold">Target Santri di SITA</th>
                    <th className="py-2 px-2 text-center font-bold w-16">Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {importMatches.map((m, idx) => {
                    if (importGradeFilter !== 'all' && m.seedRow.sheetGrade !== importGradeFilter) return null;
                    if (importStatusFilter === 'matched' && m.matchType !== 'exact') return null;
                    if (importStatusFilter === 'fuzzy' && m.matchType !== 'fuzzy') return null;
                    if (importStatusFilter === 'unmatched' && m.matchType !== 'unmatched') return null;

                    const key = `${m.seedRow.sheetGrade}_${idx}`;
                    const selectedStudentId = importOverrides[key] || '';

                    return (
                      <tr key={key} className="hover:bg-slate-50">
                        <td className="py-2 px-2 font-bold text-slate-500">Kls {m.seedRow.sheetGrade}</td>
                        <td className="py-2 px-2">
                          <div className="font-bold text-slate-800">{m.seedRow.excelName}</div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[240px]">
                            {m.seedRow.scores.map(s => `${s.juzLabel}: ${s.score}`).join(', ')}
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center">
                          {m.matchType === 'exact' ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                              Otomatis
                            </span>
                          ) : m.matchType === 'fuzzy' ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold text-[10px]">
                              Mirip
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold text-[10px]">
                              Belum
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2">
                          <select
                            value={selectedStudentId}
                            onChange={e =>
                              setImportOverrides(prev => ({ ...prev, [key]: e.target.value }))
                            }
                            className={`w-full px-2.5 py-1.5 text-xs rounded-xl border outline-none ${
                              selectedStudentId
                                ? 'bg-white border-slate-200 text-slate-800'
                                : 'bg-rose-50/50 border-rose-200 text-rose-700'
                            }`}
                          >
                            <option value="">-- Lewati (Jangan Impor) --</option>
                            {sortedStudentsForDropdown.map(st => (
                              <option key={st.id} value={st.id}>
                                [{st.class}] {st.name} (NIS: {st.nis || '-'})
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-2 text-center font-bold text-slate-600">
                          {m.seedRow.scores.length}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-600 font-medium">
                Siap impor: <strong>{importSummary.selectedStudents} santri</strong> ({importSummary.totalScoreItems} sel nilai UKJ).
              </p>
              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  disabled={importing}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleRunBulkImport}
                  disabled={importing || importSummary.totalScoreItems === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm disabled:opacity-50"
                >
                  {importing ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  <span>Simpan ke Database</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
