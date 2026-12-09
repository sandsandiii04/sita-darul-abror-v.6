-- Postcheck Read-Only: RPC Absensi Rentang Tanggal (Semesteran / Tahunan)
SELECT
  (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'get_attendance_by_range_secure') AS rpc_ok,
  CASE
    WHEN (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname = 'get_attendance_by_range_secure') = 1
    THEN 'PASS'
    ELSE 'FAIL'
  END AS overall_status;
