// services/ukjService.ts
// Layanan RPC Modul Data Nilai UKJ (Khusus Admin)

import { supabase } from '../api';
import { UkjColumn, UkjScore, User } from '../types';

function getAuthParams(user: User | null) {
  if (!user) return null;
  return {
    p_username: user.username,
    p_password: user.sessionToken || user.password
  };
}

function isSchemaMissingError(error: any): boolean {
  const msg = String(error?.message || error?.details || '').toLowerCase();
  const code = String(error?.code || '');
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    code === '42P01' ||
    msg.includes('could not find the function') ||
    msg.includes('does not exist')
  );
}

export const ukjService = {
  async getMatrix(user: User | null): Promise<{
    success: boolean;
    columns: UkjColumn[];
    scores: UkjScore[];
    migrationPending?: boolean;
    message?: string;
  }> {
    const auth = getAuthParams(user);
    if (!auth) return { success: false, columns: [], scores: [], message: 'Sesi pengguna tidak ditemukan.' };
    if (!supabase) return { success: false, columns: [], scores: [], message: 'Koneksi Supabase tidak tersedia.' };

    try {
      const { data, error } = await supabase.rpc('ukj_get_matrix_secure', auth);
      if (error) {
        if (isSchemaMissingError(error)) {
          return {
            success: false,
            columns: [],
            scores: [],
            migrationPending: true,
            message: 'Skema database Data Nilai UKJ belum diaktifkan. Silakan jalankan file supabase_ukj_migration.sql di Supabase SQL Editor.'
          };
        }
        return { success: false, columns: [], scores: [], message: error.message || 'Gagal memuat data UKJ.' };
      }
      if (!data?.success) {
        return { success: false, columns: [], scores: [], message: data?.message || 'Gagal memuat data UKJ.' };
      }
      return {
        success: true,
        columns: (data.columns || []) as UkjColumn[],
        scores: ((data.scores || []) as any[]).map(s => ({
          ...s,
          score: Number(s.score)
        }))
      };
    } catch (e: any) {
      return { success: false, columns: [], scores: [], message: e?.message || 'Terjadi kesalahan jaringan.' };
    }
  },

  async upsertColumn(
    user: User | null,
    params: { columnId?: string | null; label: string; sortOrder?: number | null }
  ): Promise<{ success: boolean; column?: UkjColumn; message?: string }> {
    const auth = getAuthParams(user);
    if (!auth || !supabase) return { success: false, message: 'Koneksi atau sesi tidak valid.' };

    const { data, error } = await supabase.rpc('ukj_upsert_column_secure', {
      ...auth,
      p_column_id: params.columnId || null,
      p_label: params.label,
      p_sort_order: params.sortOrder ?? null
    });

    if (error) return { success: false, message: error.message };
    if (!data?.success) return { success: false, message: data?.message || 'Gagal menyimpan kolom.' };
    return { success: true, column: data.column as UkjColumn };
  },

  async reorderColumns(
    user: User | null,
    columnIds: string[]
  ): Promise<{ success: boolean; message?: string }> {
    const auth = getAuthParams(user);
    if (!auth || !supabase) return { success: false, message: 'Koneksi atau sesi tidak valid.' };

    const { data, error } = await supabase.rpc('ukj_reorder_columns_secure', {
      ...auth,
      p_column_ids: columnIds
    });

    if (error) return { success: false, message: error.message };
    if (!data?.success) return { success: false, message: data?.message || 'Gagal mengurutkan kolom.' };
    return { success: true };
  },

  async deleteColumn(
    user: User | null,
    columnId: string
  ): Promise<{ success: boolean; deletedScoresCount?: number; message?: string }> {
    const auth = getAuthParams(user);
    if (!auth || !supabase) return { success: false, message: 'Koneksi atau sesi tidak valid.' };

    const { data, error } = await supabase.rpc('ukj_delete_column_secure', {
      ...auth,
      p_column_id: columnId
    });

    if (error) return { success: false, message: error.message };
    if (!data?.success) return { success: false, message: data?.message || 'Gagal menghapus kolom.' };
    return { success: true, deletedScoresCount: data.deletedScoresCount };
  },

  async upsertScore(
    user: User | null,
    params: { studentId: string; columnId: string; score: number | null; note?: string | null }
  ): Promise<{ success: boolean; deleted?: boolean; score?: UkjScore; message?: string }> {
    const auth = getAuthParams(user);
    if (!auth || !supabase) return { success: false, message: 'Koneksi atau sesi tidak valid.' };

    const { data, error } = await supabase.rpc('ukj_upsert_score_secure', {
      ...auth,
      p_student_id: params.studentId,
      p_column_id: params.columnId,
      p_score: params.score,
      p_note: params.note ?? null
    });

    if (error) return { success: false, message: error.message };
    if (!data?.success) return { success: false, message: data?.message || 'Gagal menyimpan nilai.' };
    return {
      success: true,
      deleted: Boolean(data.deleted),
      score: data.score ? { ...data.score, score: Number(data.score.score) } : undefined
    };
  },

  async bulkImportScores(
    user: User | null,
    items: { studentId: string; columnId: string; score: number; note?: string | null }[]
  ): Promise<{ success: boolean; upsertedCount?: number; skippedCount?: number; message?: string }> {
    const auth = getAuthParams(user);
    if (!auth || !supabase) return { success: false, message: 'Koneksi atau sesi tidak valid.' };

    const { data, error } = await supabase.rpc('ukj_bulk_import_scores_secure', {
      ...auth,
      p_items: items
    });

    if (error) return { success: false, message: error.message };
    if (!data?.success) return { success: false, message: data?.message || 'Gagal mengimpor nilai.' };
    return {
      success: true,
      upsertedCount: data.upsertedCount,
      skippedCount: data.skippedCount,
      message: data.message
    };
  }
};
