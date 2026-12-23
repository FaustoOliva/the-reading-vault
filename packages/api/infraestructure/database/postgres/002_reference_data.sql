-- 002_reference_data.sql
-- Reference rows required by the domain (statuses and editorial book types).
-- Idempotent: safe to re-run against an already seeded database.

INSERT INTO BookStatuses (id, internal_code, display_name, ui_color) VALUES
    (1, 'WISH_LIST', 'Wish List', '#FFA500'),
    (2, 'READING', 'Reading', '#007BFF'),
    (3, 'COMPLETED', 'Completed', '#28A745'),
    (4, 'ABANDONED', 'Abandoned', '#DC3545'),
    (5, 'PENDING_SCORE', 'Review Pending', '#F59E0B')
ON CONFLICT (id) DO NOTHING;

INSERT INTO BookTypes (id, name) VALUES
    (1, 'Novela'),
    (2, 'Cuento'),
    (3, 'Colección de cuentos'),
    (4, 'Autobiografía'),
    (5, 'Memorias'),
    (6, 'Crónica'),
    (7, 'Dramaturgia')
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('bookstatuses', 'id'), COALESCE((SELECT MAX(id) FROM BookStatuses), 1));
SELECT setval(pg_get_serial_sequence('booktypes', 'id'), COALESCE((SELECT MAX(id) FROM BookTypes), 1));
