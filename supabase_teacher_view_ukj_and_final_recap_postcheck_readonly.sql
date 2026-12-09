-- Postcheck Read-Only: Patch Akses Read-Only Guru Halaqah (UKJ + Rekap Nilai Akhir)
SELECT
  (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'ukj_get_matrix_secure') AS ukj_matrix_rpc_ok,
  (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'get_teacher_final_recap_data_secure') AS teacher_final_recap_rpc_ok,
  CASE
    WHEN (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname IN ('ukj_get_matrix_secure', 'get_teacher_final_recap_data_secure')) = 2
    THEN 'PASS'
    ELSE 'FAIL'
  END AS overall_status;
