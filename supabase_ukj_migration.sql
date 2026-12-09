-- ============================================================================
-- SITA DARUL ABROR — MIGRASI MODUL DATA NILAI UKJ (KHUSUS ADMIN)
-- ============================================================================
-- Sifat: ADDITIVE, IDEMPOTENT, TERISOLASI (tidak mengubah tabel existing).
-- Keamanan: RLS aktif (direct anon/authenticated ditolak), seluruh operasi
--           melalui RPC SECURITY DEFINER yang memvalidasi sesi & role = 'admin'.
-- ============================================================================

BEGIN;

-- 1. Tabel Definisi Kolom UKJ (Dinamis: Tambah, Edit, Urutkan, Hapus)
CREATE TABLE IF NOT EXISTS public.ukj_columns (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_ukj_columns_label_not_empty CHECK (length(trim(label)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_ukj_columns_sort_order
    ON public.ukj_columns (sort_order ASC, created_at ASC);

-- 2. Tabel Nilai UKJ per Santri x Kolom
CREATE TABLE IF NOT EXISTS public.ukj_scores (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    column_id TEXT NOT NULL REFERENCES public.ukj_columns(id) ON DELETE CASCADE,
    score NUMERIC(5,2) NOT NULL,
    note TEXT,
    updated_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_ukj_scores_student_column UNIQUE (student_id, column_id),
    CONSTRAINT chk_ukj_scores_range CHECK (score >= 0 AND score <= 100)
);

CREATE INDEX IF NOT EXISTS idx_ukj_scores_student_id
    ON public.ukj_scores (student_id);

CREATE INDEX IF NOT EXISTS idx_ukj_scores_column_id
    ON public.ukj_scores (column_id);

-- 3. Row Level Security (Strict: Deny Direct Table Access; RPC-Only)
ALTER TABLE public.ukj_columns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ukj_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ukj_columns_deny_direct ON public.ukj_columns;
CREATE POLICY ukj_columns_deny_direct ON public.ukj_columns
    FOR ALL
    USING (false)
    WITH CHECK (false);

DROP POLICY IF EXISTS ukj_scores_deny_direct ON public.ukj_scores;
CREATE POLICY ukj_scores_deny_direct ON public.ukj_scores
    FOR ALL
    USING (false)
    WITH CHECK (false);

REVOKE ALL ON TABLE public.ukj_columns FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.ukj_scores FROM PUBLIC, anon, authenticated;

-- 4. Seed 22 Kolom Standar Awal (Hanya jika tabel ukj_columns masih kosong)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.ukj_columns) THEN
        INSERT INTO public.ukj_columns (id, label, sort_order) VALUES
            ('ukj_col_juz_30', 'Juz 30', 1),
            ('ukj_col_juz_29', 'Juz 29', 2),
            ('ukj_col_juz_28', 'Juz 28', 3),
            ('ukj_col_juz_27', 'Juz 27', 4),
            ('ukj_col_juz_26', 'Juz 26', 5),
            ('ukj_col_juz_25', 'Juz 25', 6),
            ('ukj_col_juz_24', 'Juz 24', 7),
            ('ukj_col_juz_1',  'Juz 1',  8),
            ('ukj_col_juz_2',  'Juz 2',  9),
            ('ukj_col_juz_3',  'Juz 3',  10),
            ('ukj_col_juz_4',  'Juz 4',  11),
            ('ukj_col_juz_5',  'Juz 5',  12),
            ('ukj_col_juz_6',  'Juz 6',  13),
            ('ukj_col_juz_7',  'Juz 7',  14),
            ('ukj_col_juz_8',  'Juz 8',  15),
            ('ukj_col_juz_9',  'Juz 9',  16),
            ('ukj_col_juz_10', 'Juz 10', 17),
            ('ukj_col_juz_11', 'Juz 11', 18),
            ('ukj_col_juz_12', 'Juz 12', 19),
            ('ukj_col_juz_13', 'Juz 13', 20),
            ('ukj_col_juz_14', 'Juz 14', 21),
            ('ukj_col_juz_15', 'Juz 15', 22)
        ON CONFLICT (id) DO NOTHING;
    END IF;
END $$;

-- ============================================================================
-- 5. RPC KHUSUS ADMIN (SECURITY DEFINER)
-- ============================================================================

-- 5a. Ambil Seluruh Kolom & Nilai UKJ
CREATE OR REPLACE FUNCTION public.ukj_get_matrix_secure(
    p_username TEXT,
    p_password TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_auth RECORD;
    v_columns JSONB;
    v_scores JSONB;
BEGIN
    SELECT * INTO v_auth FROM public.validate_session_or_credential(p_username, p_password);
    IF NOT v_auth.out_is_valid THEN
        RETURN jsonb_build_object('success', false, 'message', 'Autentikasi gagal: Sesi tidak valid atau telah kedaluwarsa.');
    END IF;
    IF v_auth.out_role != 'admin' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Akses ditolak: Modul Data Nilai UKJ khusus untuk Admin.');
    END IF;

    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', c.id,
            'label', c.label,
            'sortOrder', c.sort_order,
            'createdBy', c.created_by,
            'createdAt', c.created_at,
            'updatedAt', c.updated_at
        ) ORDER BY c.sort_order ASC, c.created_at ASC
    ), '[]'::jsonb)
    INTO v_columns
    FROM public.ukj_columns c;

    SELECT COALESCE(jsonb_agg(
        jsonb_build_object(
            'id', s.id,
            'studentId', s.student_id,
            'columnId', s.column_id,
            'score', s.score,
            'note', s.note,
            'updatedBy', s.updated_by,
            'createdAt', s.created_at,
            'updatedAt', s.updated_at
        )
    ), '[]'::jsonb)
    INTO v_scores
    FROM public.ukj_scores s;

    RETURN jsonb_build_object(
        'success', true,
        'columns', v_columns,
        'scores', v_scores
    );
END;
$$;

-- 5b. Tambah atau Edit Kolom UKJ
CREATE OR REPLACE FUNCTION public.ukj_upsert_column_secure(
    p_username TEXT,
    p_password TEXT,
    p_column_id TEXT DEFAULT NULL,
    p_label TEXT DEFAULT '',
    p_sort_order INTEGER DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_auth RECORD;
    v_clean_label TEXT := trim(COALESCE(p_label, ''));
    v_col_id TEXT;
    v_order INTEGER;
    v_row RECORD;
BEGIN
    SELECT * INTO v_auth FROM public.validate_session_or_credential(p_username, p_password);
    IF NOT v_auth.out_is_valid THEN
        RETURN jsonb_build_object('success', false, 'message', 'Autentikasi gagal: Sesi tidak valid atau telah kedaluwarsa.');
    END IF;
    IF v_auth.out_role != 'admin' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Akses ditolak: Hanya Admin yang dapat mengelola kolom UKJ.');
    END IF;

    IF v_clean_label = '' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Nama kolom tidak boleh kosong.');
    END IF;

    IF p_column_id IS NOT NULL AND trim(p_column_id) != '' THEN
        -- Cek duplikasi nama kolom lain (case-insensitive)
        IF EXISTS (
            SELECT 1 FROM public.ukj_columns
            WHERE lower(trim(label)) = lower(v_clean_label) AND id != p_column_id
        ) THEN
            RETURN jsonb_build_object('success', false, 'message', 'Kolom dengan nama "' || v_clean_label || '" sudah ada.');
        END IF;

        UPDATE public.ukj_columns
        SET
            label = v_clean_label,
            sort_order = COALESCE(p_sort_order, sort_order),
            updated_at = now()
        WHERE id = p_column_id
        RETURNING * INTO v_row;

        IF NOT FOUND THEN
            RETURN jsonb_build_object('success', false, 'message', 'Kolom tidak ditemukan.');
        END IF;
    ELSE
        IF EXISTS (
            SELECT 1 FROM public.ukj_columns
            WHERE lower(trim(label)) = lower(v_clean_label)
        ) THEN
            RETURN jsonb_build_object('success', false, 'message', 'Kolom dengan nama "' || v_clean_label || '" sudah ada.');
        END IF;

        SELECT COALESCE(MAX(sort_order), 0) + 1 INTO v_order FROM public.ukj_columns;
        v_col_id := 'ukj_col_' || extract(epoch from now())::bigint || '_' || substr(md5(random()::text), 1, 6);

        INSERT INTO public.ukj_columns (id, label, sort_order, created_by, created_at, updated_at)
        VALUES (v_col_id, v_clean_label, COALESCE(p_sort_order, v_order), v_auth.out_user_id, now(), now())
        RETURNING * INTO v_row;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'column', jsonb_build_object(
            'id', v_row.id,
            'label', v_row.label,
            'sortOrder', v_row.sort_order,
            'createdBy', v_row.created_by,
            'createdAt', v_row.created_at,
            'updatedAt', v_row.updated_at
        )
    );
END;
$$;

-- 5c. Ubah Urutan Kolom UKJ
CREATE OR REPLACE FUNCTION public.ukj_reorder_columns_secure(
    p_username TEXT,
    p_password TEXT,
    p_column_ids JSONB
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_auth RECORD;
    v_idx INTEGER := 1;
    v_col_id TEXT;
BEGIN
    SELECT * INTO v_auth FROM public.validate_session_or_credential(p_username, p_password);
    IF NOT v_auth.out_is_valid THEN
        RETURN jsonb_build_object('success', false, 'message', 'Autentikasi gagal.');
    END IF;
    IF v_auth.out_role != 'admin' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Akses ditolak: Khusus Admin.');
    END IF;

    IF p_column_ids IS NULL OR jsonb_typeof(p_column_ids) != 'array' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Daftar urutan kolom tidak valid.');
    END IF;

    FOR v_col_id IN SELECT jsonb_array_elements_text(p_column_ids)
    LOOP
        UPDATE public.ukj_columns
        SET sort_order = v_idx, updated_at = now()
        WHERE id = v_col_id;
        v_idx := v_idx + 1;
    END LOOP;

    RETURN jsonb_build_object('success', true, 'message', 'Urutan kolom berhasil diperbarui.');
END;
$$;

-- 5d. Hapus Kolom UKJ (beserta seluruh nilai pada kolom tersebut)
CREATE OR REPLACE FUNCTION public.ukj_delete_column_secure(
    p_username TEXT,
    p_password TEXT,
    p_column_id TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_auth RECORD;
    v_deleted_scores INTEGER := 0;
BEGIN
    SELECT * INTO v_auth FROM public.validate_session_or_credential(p_username, p_password);
    IF NOT v_auth.out_is_valid THEN
        RETURN jsonb_build_object('success', false, 'message', 'Autentikasi gagal.');
    END IF;
    IF v_auth.out_role != 'admin' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Akses ditolak: Khusus Admin.');
    END IF;

    SELECT COUNT(*)::int INTO v_deleted_scores FROM public.ukj_scores WHERE column_id = p_column_id;

    DELETE FROM public.ukj_columns WHERE id = p_column_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'message', 'Kolom tidak ditemukan.');
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'deletedScoresCount', v_deleted_scores,
        'message', 'Kolom berhasil dihapus.'
    );
END;
$$;

-- 5e. Simpan / Edit / Hapus Nilai UKJ (p_score = NULL berarti hapus nilai)
CREATE OR REPLACE FUNCTION public.ukj_upsert_score_secure(
    p_username TEXT,
    p_password TEXT,
    p_student_id TEXT,
    p_column_id TEXT,
    p_score NUMERIC DEFAULT NULL,
    p_note TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_auth RECORD;
    v_row RECORD;
    v_id TEXT;
BEGIN
    SELECT * INTO v_auth FROM public.validate_session_or_credential(p_username, p_password);
    IF NOT v_auth.out_is_valid THEN
        RETURN jsonb_build_object('success', false, 'message', 'Autentikasi gagal.');
    END IF;
    IF v_auth.out_role != 'admin' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Akses ditolak: Hanya Admin yang dapat mengubah nilai UKJ.');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.students WHERE id = p_student_id) THEN
        RETURN jsonb_build_object('success', false, 'message', 'Santri tidak ditemukan di database.');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.ukj_columns WHERE id = p_column_id) THEN
        RETURN jsonb_build_object('success', false, 'message', 'Kolom UKJ tidak ditemukan.');
    END IF;

    IF p_score IS NULL THEN
        DELETE FROM public.ukj_scores
        WHERE student_id = p_student_id AND column_id = p_column_id;

        RETURN jsonb_build_object(
            'success', true,
            'deleted', true,
            'studentId', p_student_id,
            'columnId', p_column_id
        );
    END IF;

    IF p_score < 0 OR p_score > 100 THEN
        RETURN jsonb_build_object('success', false, 'message', 'Nilai UKJ harus berada di antara 0 dan 100.');
    END IF;

    v_id := 'ukj_sc_' || p_student_id || '_' || p_column_id;

    INSERT INTO public.ukj_scores (id, student_id, column_id, score, note, updated_by, created_at, updated_at)
    VALUES (v_id, p_student_id, p_column_id, ROUND(p_score, 2), NULLIF(trim(COALESCE(p_note, '')), ''), v_auth.out_user_id, now(), now())
    ON CONFLICT (student_id, column_id) DO UPDATE SET
        score = EXCLUDED.score,
        note = EXCLUDED.note,
        updated_by = EXCLUDED.updated_by,
        updated_at = now()
    RETURNING * INTO v_row;

    RETURN jsonb_build_object(
        'success', true,
        'deleted', false,
        'score', jsonb_build_object(
            'id', v_row.id,
            'studentId', v_row.student_id,
            'columnId', v_row.column_id,
            'score', v_row.score,
            'note', v_row.note,
            'updatedBy', v_row.updated_by,
            'createdAt', v_row.created_at,
            'updatedAt', v_row.updated_at
        )
    );
END;
$$;

-- 5f. Impor Massal Nilai UKJ (Atomik)
CREATE OR REPLACE FUNCTION public.ukj_bulk_import_scores_secure(
    p_username TEXT,
    p_password TEXT,
    p_items JSONB
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_auth RECORD;
    v_item JSONB;
    v_student_id TEXT;
    v_column_id TEXT;
    v_score NUMERIC;
    v_note TEXT;
    v_upserted INTEGER := 0;
    v_skipped INTEGER := 0;
BEGIN
    SELECT * INTO v_auth FROM public.validate_session_or_credential(p_username, p_password);
    IF NOT v_auth.out_is_valid THEN
        RETURN jsonb_build_object('success', false, 'message', 'Autentikasi gagal.');
    END IF;
    IF v_auth.out_role != 'admin' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Akses ditolak: Khusus Admin.');
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) != 'array' THEN
        RETURN jsonb_build_object('success', false, 'message', 'Payload impor tidak valid.');
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
        v_student_id := NULLIF(trim(COALESCE(v_item->>'studentId', '')), '');
        v_column_id := NULLIF(trim(COALESCE(v_item->>'columnId', '')), '');
        v_note := NULLIF(trim(COALESCE(v_item->>'note', '')), '');

        BEGIN
            v_score := (v_item->>'score')::NUMERIC;
        EXCEPTION WHEN OTHERS THEN
            v_score := NULL;
        END;

        IF v_student_id IS NULL OR v_column_id IS NULL OR v_score IS NULL OR v_score < 0 OR v_score > 100 THEN
            v_skipped := v_skipped + 1;
            CONTINUE;
        END IF;

        IF NOT EXISTS (SELECT 1 FROM public.students WHERE id = v_student_id)
           OR NOT EXISTS (SELECT 1 FROM public.ukj_columns WHERE id = v_column_id) THEN
            v_skipped := v_skipped + 1;
            CONTINUE;
        END IF;

        INSERT INTO public.ukj_scores (id, student_id, column_id, score, note, updated_by, created_at, updated_at)
        VALUES ('ukj_sc_' || v_student_id || '_' || v_column_id, v_student_id, v_column_id, ROUND(v_score, 2), v_note, v_auth.out_user_id, now(), now())
        ON CONFLICT (student_id, column_id) DO UPDATE SET
            score = EXCLUDED.score,
            note = COALESCE(EXCLUDED.note, public.ukj_scores.note),
            updated_by = EXCLUDED.updated_by,
            updated_at = now();

        v_upserted := v_upserted + 1;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'upsertedCount', v_upserted,
        'skippedCount', v_skipped,
        'message', 'Berhasil mengimpor ' || v_upserted || ' nilai UKJ.'
    );
END;
$$;

-- 6. Hak Eksekusi RPC
REVOKE ALL ON FUNCTION public.ukj_get_matrix_secure(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ukj_upsert_column_secure(TEXT, TEXT, TEXT, TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ukj_reorder_columns_secure(TEXT, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ukj_delete_column_secure(TEXT, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ukj_upsert_score_secure(TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.ukj_bulk_import_scores_secure(TEXT, TEXT, JSONB) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.ukj_get_matrix_secure(TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ukj_upsert_column_secure(TEXT, TEXT, TEXT, TEXT, INTEGER) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ukj_reorder_columns_secure(TEXT, TEXT, JSONB) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ukj_delete_column_secure(TEXT, TEXT, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ukj_upsert_score_secure(TEXT, TEXT, TEXT, TEXT, NUMERIC, TEXT) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ukj_bulk_import_scores_secure(TEXT, TEXT, JSONB) TO anon, authenticated, service_role;

COMMIT;
