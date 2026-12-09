-- ============================================================================
-- SITA DARUL ABROR — PATCH AKSES READ-ONLY GURU HALAQAH
-- 1. Data Nilai UKJ (ukj_get_matrix_secure): Guru hanya bisa melihat nilai
--    santri binaannya sendiri (students.teacher_id = v_auth.out_user_id).
--    Semua RPC tulis UKJ tetap 100% KHUSUS ADMIN.
-- 2. Rekap Nilai Akhir (get_teacher_final_recap_data_secure): RPC baru khusus
--    read-only agar Guru Halaqah dapat melihat Rekap Nilai Akhir (UTS, UAS,
--    UAS Multi-Sesi, Remedial) khusus santri binaannya sendiri tanpa mengubah
--    RPC pelaksanaan UTS/UAS/Remedial yang sudah ada.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. PERBARUI ukj_get_matrix_secure (READ-ONLY UNTUK GURU HALAQAH)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ukj_get_matrix_secure(
  p_username TEXT,
  p_password TEXT
)
RETURNS JSONB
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
  IF NOT COALESCE(v_auth.out_is_valid, false) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Autentikasi gagal: Sesi tidak valid.');
  END IF;
  IF v_auth.out_role NOT IN ('admin', 'teacher') THEN
    RETURN jsonb_build_object('success', false, 'message', 'Akses ditolak: Anda tidak memiliki izin melihat Data Nilai UKJ.');
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'label', c.label,
      'sortOrder', c.sort_order,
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
      'updatedAt', s.updated_at
    )
  ), '[]'::jsonb)
  INTO v_scores
  FROM public.ukj_scores s
  WHERE v_auth.out_role = 'admin'
     OR EXISTS (
          SELECT 1
          FROM public.students st
          WHERE st.id = s.student_id
            AND st.teacher_id = v_auth.out_user_id
        );

  RETURN jsonb_build_object(
    'success', true,
    'readOnly', (v_auth.out_role <> 'admin'),
    'columns', v_columns,
    'scores', v_scores
  );
END;
$$;

REVOKE ALL ON FUNCTION public.ukj_get_matrix_secure(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ukj_get_matrix_secure(TEXT, TEXT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. RPC BARU READ-ONLY: get_teacher_final_recap_data_secure
--    Mengembalikan konfigurasi semester & data UTS/UAS/Remedial HANYA untuk
--    santri binaan guru (students.teacher_id = v_auth.out_user_id).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_teacher_final_recap_data_secure(
  p_username TEXT,
  p_password TEXT,
  p_uts_period_id TEXT DEFAULT NULL,
  p_uas_period_id TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_auth RECORD;
  v_configs JSONB := '[]'::jsonb;
  v_uts_students JSONB := '[]'::jsonb;
  v_uas_students JSONB := '[]'::jsonb;
  v_uas_sessions JSONB := '[]'::jsonb;
  v_remedial_students JSONB := '[]'::jsonb;
BEGIN
  SELECT * INTO v_auth FROM public.validate_session_or_credential(p_username, p_password);
  IF NOT COALESCE(v_auth.out_is_valid, false) THEN
    RETURN jsonb_build_object('success', false, 'message', 'Autentikasi gagal: Sesi tidak valid atau telah kedaluwarsa.');
  END IF;
  IF v_auth.out_role NOT IN ('admin', 'teacher') THEN
    RETURN jsonb_build_object('success', false, 'message', 'Akses ditolak: Hanya Admin atau Guru Halaqah yang dapat melihat Rekap Nilai Akhir.');
  END IF;

  -- A. Konfigurasi evaluasi semester (read-only metadata)
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', c.id,
      'academicTermId', c.academic_term_id,
      'academicYear', t.academic_year,
      'semester', t.semester,
      'name', c.name,
      'utsPeriodId', c.uts_period_id,
      'utsPeriodName', pu.name,
      'utsKkm', pu.kkm,
      'uasPeriodId', c.uas_period_id,
      'uasPeriodName', pa.name,
      'uasKkm', pa.kkm,
      'utsWeight', c.uts_weight,
      'uasWeight', c.uas_weight,
      'createdAt', c.created_at,
      'updatedAt', c.updated_at
    ) ORDER BY c.created_at DESC
  ), '[]'::jsonb)
  INTO v_configs
  FROM public.semester_evaluation_configs c
  JOIN public.academic_terms t ON t.id = c.academic_term_id
  JOIN public.exam_periods pu ON pu.id = c.uts_period_id
  JOIN public.exam_periods pa ON pa.id = c.uas_period_id;

  -- B. Data UTS santri binaan
  IF p_uts_period_id IS NOT NULL AND btrim(p_uts_period_id) <> '' THEN
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'studentId', s.id,
        'studentName', s.name,
        'studentNis', s.nis,
        'class', s.class,
        'halaqah', s.halaqah,
        'teacherId', s.teacher_id,
        'teacherName', tu.name,
        'examinerId', COALESCE(a.examiner_user_id, p.teacher_id_snapshot, s.teacher_id),
        'examinerName', COALESCE(eu.name, tu.name, 'Guru Halaqah'),
        'hasAssignment', (a.id IS NOT NULL),
        'snapshotId', snap.id,
        'snapshotStatus', snap.status,
        'startSurahName', snap.start_surah_name,
        'startAyah', snap.start_ayah,
        'endSurahName', snap.end_surah_name,
        'endAyah', snap.end_ayah,
        'memorizationDirection', snap.memorization_direction,
        'questionSetId', qs.id,
        'questionSetStatus', qs.status,
        'attemptId', att.id,
        'attemptStatus', att.status,
        'attemptNumber', att.attempt_number,
        'totalScore', att.total_score,
        'startedAt', att.started_at,
        'submittedAt', att.submitted_at,
        'completedQuestionsCount', COALESCE((
          SELECT COUNT(*) FROM public.exam_question_assessments eqa
          WHERE eqa.exam_attempt_id = att.id AND eqa.completed_at IS NOT NULL
        ), 0)
      ) ORDER BY s.class ASC, s.name ASC
    ), '[]'::jsonb)
    INTO v_uts_students
    FROM public.exam_participants p
    JOIN public.students s ON s.id = p.student_id
    LEFT JOIN public.users tu ON tu.id = s.teacher_id
    LEFT JOIN public.exam_examiner_assignments a ON a.exam_period_id = p.exam_period_id AND a.student_id = p.student_id
    LEFT JOIN public.users eu ON eu.id = a.examiner_user_id
    LEFT JOIN public.exam_material_snapshots snap ON snap.exam_period_id = p.exam_period_id AND snap.student_id = p.student_id
    LEFT JOIN public.exam_question_sets qs ON qs.exam_period_id = p.exam_period_id AND qs.student_id = p.student_id AND qs.status IN ('locked', 'stale')
    LEFT JOIN LATERAL (
      SELECT * FROM public.exam_attempts ea
      WHERE ea.exam_period_id = p.exam_period_id AND ea.student_id = p.student_id AND ea.status IN ('in_progress', 'submitted')
      ORDER BY ea.attempt_number DESC LIMIT 1
    ) att ON true
    WHERE p.exam_period_id = p_uts_period_id
      AND (v_auth.out_role = 'admin' OR s.teacher_id = v_auth.out_user_id);
  END IF;

  -- C. Data UAS + Multi-Sesi UAS santri binaan
  IF p_uas_period_id IS NOT NULL AND btrim(p_uas_period_id) <> '' THEN
    SELECT COALESCE(jsonb_agg(
      jsonb_build_object(
        'studentId', s.id,
        'studentName', s.name,
        'studentNis', s.nis,
        'class', s.class,
        'halaqah', s.halaqah,
        'teacherId', s.teacher_id,
        'teacherName', tu.name,
        'examinerId', COALESCE(att.actual_examiner_id, a.examiner_user_id, p.teacher_id_snapshot, s.teacher_id),
        'examinerName', COALESCE(att.actual_examiner_name, eu.name, tu.name, 'Penguji UAS'),
        'hasAssignment', (a.id IS NOT NULL),
        'snapshotId', snap.id,
        'snapshotStatus', snap.status,
        'startSurah', snap.start_surah,
        'startAyah', snap.start_ayah,
        'endSurah', snap.end_surah,
        'endAyah', snap.end_ayah,
        'startPage', snap.start_page,
        'endPage', snap.end_page,
        'startSurahName', snap.start_surah_name,
        'endSurahName', snap.end_surah_name,
        'memorizationDirection', snap.memorization_direction,
        'questionSetId', qs.id,
        'questionSetStatus', qs.status,
        'questionSetVersion', qs.version,
        'attemptId', att.id,
        'attemptStatus', att.status,
        'attemptNumber', att.attempt_number,
        'sessionNumber', COALESCE(att.session_number, 1),
        'actualExaminerId', att.actual_examiner_id,
        'actualExaminerName', att.actual_examiner_name,
        'totalScore', att.total_score,
        'startedAt', att.started_at,
        'submittedAt', att.submitted_at,
        'completedQuestionsCount', COALESCE((
          SELECT COUNT(*) FROM public.exam_question_assessments eqa
          WHERE eqa.exam_attempt_id = att.id AND eqa.completed_at IS NOT NULL
        ), 0)
      ) ORDER BY s.class ASC, s.name ASC
    ), '[]'::jsonb)
    INTO v_uas_students
    FROM public.exam_participants p
    JOIN public.students s ON s.id = p.student_id
    LEFT JOIN public.users tu ON tu.id = s.teacher_id
    LEFT JOIN public.exam_examiner_assignments a ON a.exam_period_id = p.exam_period_id AND a.student_id = p.student_id
    LEFT JOIN public.users eu ON eu.id = a.examiner_user_id
    LEFT JOIN public.exam_material_snapshots snap ON snap.exam_period_id = p.exam_period_id AND snap.student_id = p.student_id
    LEFT JOIN public.exam_question_sets qs ON qs.exam_period_id = p.exam_period_id AND qs.student_id = p.student_id AND qs.status IN ('locked', 'pending_mandatory', 'stale')
    LEFT JOIN LATERAL (
      SELECT * FROM public.exam_attempts ea
      WHERE ea.exam_period_id = p.exam_period_id AND ea.student_id = p.student_id AND ea.status IN ('in_progress', 'submitted')
      ORDER BY ea.attempt_number DESC LIMIT 1
    ) att ON true
    WHERE p.exam_period_id = p_uas_period_id
      AND s.class NOT ILIKE '%7-UJI%'
      AND (v_auth.out_role = 'admin' OR s.teacher_id = v_auth.out_user_id);

    SELECT COALESCE(jsonb_agg(row_to_json(ses) ORDER BY ses.student_id, ses.session_number), '[]'::jsonb)
    INTO v_uas_sessions
    FROM public.exam_uas_sessions ses
    WHERE ses.exam_period_id = p_uas_period_id
      AND ses.status <> 'void'
      AND (
        v_auth.out_role = 'admin'
        OR EXISTS (
          SELECT 1 FROM public.students st
          WHERE st.id = ses.student_id AND st.teacher_id = v_auth.out_user_id
        )
      );
  END IF;

  -- D. Data Remedial santri binaan
  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO v_remedial_students
  FROM (
    SELECT
      s.id AS "remedialSessionId",
      s.original_exam_period_id AS "examPeriodId",
      ep.name AS "periodName",
      ep.exam_type AS "periodExamType",
      s.exam_type AS "examType",
      ep.kkm AS "kkm",
      st.id AS "studentId",
      st.name AS "studentName",
      st.nis AS "nis",
      st.class AS "className",
      st.class AS "class",
      s.examiner_user_id AS "examinerId",
      eu.name AS "examinerName",
      s.status AS "sessionStatus",
      s.remedial_question_set_id AS "remedialQuestionSetId",
      rqs.status AS "questionSetStatus",
      rqs.material_fingerprint AS "materialFingerprint",
      orig_att.id AS "originalAttemptId",
      orig_att.total_score AS "originalScore",
      ra.id AS "remedialAttemptId",
      ra.status AS "remedialAttemptStatus",
      ra.total_score AS "remedialScore",
      ra.started_at AS "remedialStartedAt",
      ra.submitted_at AS "remedialSubmittedAt",
      CASE WHEN ra.status = 'submitted' THEN ra.total_score ELSE orig_att.total_score END AS "effectiveScore",
      CASE
        WHEN ra.status = 'submitted' AND ra.total_score >= ep.kkm THEN 'TUNTAS_MELALUI_REMEDIAL'
        WHEN ra.status = 'submitted' AND ra.total_score < ep.kkm THEN 'BELUM_TUNTAS_SETELAH_REMEDIAL'
        WHEN ra.status IN ('in_progress', 'reopened') THEN 'SEDANG_REMEDIAL'
        WHEN rqs.status = 'locked' THEN 'REMEDIAL_DIJADWALKAN'
        ELSE 'PERLU_REMEDIAL'
      END AS "derivedStatus",
      (SELECT COUNT(*) FROM public.exam_remedial_questions eq WHERE eq.remedial_question_set_id = s.remedial_question_set_id) AS "questionCount",
      (SELECT COUNT(*) FROM public.exam_remedial_question_assessments eqa WHERE eqa.remedial_attempt_id = ra.id AND eqa.completed_at IS NOT NULL) AS "completedQuestionCount"
    FROM public.exam_remedial_sessions s
    JOIN public.students st ON st.id = s.student_id
    JOIN public.exam_periods ep ON ep.id = s.original_exam_period_id
    LEFT JOIN public.exam_attempts orig_att ON orig_att.id = s.original_attempt_id
    JOIN public.exam_remedial_question_sets rqs ON rqs.id = s.remedial_question_set_id
    LEFT JOIN public.users eu ON eu.id = s.examiner_user_id
    LEFT JOIN public.exam_remedial_attempts ra ON ra.remedial_session_id = s.id
    WHERE rqs.status = 'locked'
      AND (v_auth.out_role = 'admin' OR st.teacher_id = v_auth.out_user_id)
    ORDER BY st.name ASC
  ) t;

  RETURN jsonb_build_object(
    'success', true,
    'configs', v_configs,
    'utsStudents', v_uts_students,
    'uasStudents', v_uas_students,
    'uasSessions', v_uas_sessions,
    'remedialStudents', v_remedial_students
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_teacher_final_recap_data_secure(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_teacher_final_recap_data_secure(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

COMMIT;
