-- ============================================================================
-- SITA DARUL ABROR — POSTCHECK MODUL DATA NILAI UKJ (READ-ONLY)
-- ============================================================================
SELECT
    (SELECT COUNT(*) FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name IN ('ukj_columns', 'ukj_scores')) AS tables_ok,
    (SELECT COUNT(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname IN ('ukj_columns', 'ukj_scores') AND c.relrowsecurity = true) AS rls_ok,
    (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN (
           'ukj_get_matrix_secure',
           'ukj_upsert_column_secure',
           'ukj_reorder_columns_secure',
           'ukj_delete_column_secure',
           'ukj_upsert_score_secure',
           'ukj_bulk_import_scores_secure'
       )) AS rpcs_ok,
    (SELECT COUNT(*) FROM public.ukj_columns) AS default_columns_count,
    CASE
        WHEN (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('ukj_columns', 'ukj_scores')) = 2
         AND (SELECT COUNT(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relname IN ('ukj_columns', 'ukj_scores') AND c.relrowsecurity = true) = 2
         AND (SELECT COUNT(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname IN ('ukj_get_matrix_secure','ukj_upsert_column_secure','ukj_reorder_columns_secure','ukj_delete_column_secure','ukj_upsert_score_secure','ukj_bulk_import_scores_secure')) = 6
         AND (SELECT COUNT(*) FROM public.ukj_columns) >= 22
        THEN 'PASS'
        ELSE 'FAIL'
    END AS overall_status;
