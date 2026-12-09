-- ============================================================================
-- SITA DARUL ABROR — PATCH RPC ABSENSI RENTANG TANGGAL (SEMESTERAN / TAHUNAN)
-- Memperbaiki laporan absensi Semesteran (Jul-Des / Jan-Jun), Bulanan lama,
-- dan Tahunan agar seluruh guru & admin menerima data absensi lengkap sesuai
-- rentang tanggal (sebelumnya load_secure_data dibatasi 35 hari untuk guru
-- dan 90 hari untuk admin demi performa login awal).
-- Tidak mengubah load_secure_data maupun modul lainnya.
-- ============================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.get_attendance_by_range_secure(
  p_username TEXT,
  p_password TEXT,
  p_start_date DATE,
  p_end_date DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_auth RECORD;
  v_rows JSONB := '[]'::jsonb;
BEGIN
  SELECT * INTO v_auth FROM public.validate_session_or_credential(p_username, p_password);
  IF NOT COALESCE(v_auth.out_is_valid, false) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Autentikasi gagal: Sesi tidak valid.');
  END IF;

  IF p_start_date IS NULL OR p_end_date IS NULL OR p_end_date < p_start_date THEN
    RETURN jsonb_build_object('success', false, 'message', 'Rentang tanggal tidak valid.');
  END IF;

  IF v_auth.out_role = 'admin' THEN
    SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.date ASC, a.session ASC), '[]'::jsonb)
    INTO v_rows
    FROM public.attendance a
    WHERE a.date >= p_start_date
      AND a.date <= p_end_date;
  ELSIF v_auth.out_role IN ('teacher', 'ustadz') THEN
    -- Guru menerima seluruh absensi santri binaannya + absensi dirinya sendiri dalam rentang tanggal
    SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.date ASC, a.session ASC), '[]'::jsonb)
    INTO v_rows
    FROM public.attendance a
    WHERE a.date >= p_start_date
      AND a.date <= p_end_date
      AND (
        (
          a.type = 'student'
          AND btrim(split_part(a.user_id, '|', 1)) IN (
            SELECT s.id FROM public.students s WHERE s.teacher_id = v_auth.out_user_id
          )
        )
        OR (
          a.type = 'teacher'
          AND btrim(split_part(a.user_id, '|', 1)) = v_auth.out_user_id
        )
      );
  ELSIF v_auth.out_role = 'parent' THEN
    SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.date ASC, a.session ASC), '[]'::jsonb)
    INTO v_rows
    FROM public.attendance a
    WHERE a.date >= p_start_date
      AND a.date <= p_end_date
      AND btrim(split_part(a.user_id, '|', 1)) = v_auth.out_user_id;
  ELSE
    RETURN jsonb_build_object('success', false, 'message', 'Akses ditolak.');
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'attendance', v_rows
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_attendance_by_range_secure(TEXT, TEXT, DATE, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_attendance_by_range_secure(TEXT, TEXT, DATE, DATE) TO anon, authenticated;

COMMIT;
