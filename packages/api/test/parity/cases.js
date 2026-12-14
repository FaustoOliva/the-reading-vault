/**
 * Parity endpoint matrix.
 *
 * Every GET endpoint exercised against the live database, with a spread of
 * query parameters covering each filter branch in the repositories.
 * The baseline is captured from SQL Server (Phase 0) and replayed against
 * PostgreSQL (Phase 3+) — any difference is a migration regression.
 */
export const parityCases = [
  // Health
  "/api/healthCheck",

  // Books — unfiltered and paginated
  "/api/books",
  "/api/books?page=1&limit=10",
  "/api/books?page=2&limit=5",
  "/api/books?page=3&limit=7",

  // Books — single-status and multi-status filters
  "/api/books?status=WISH_LIST",
  "/api/books?status=READING",
  "/api/books?status=COMPLETED",
  "/api/books?status=ABANDONED",
  "/api/books?statuses=COMPLETED,ABANDONED",
  "/api/books?statuses=WISH_LIST,READING,COMPLETED",

  // Books — relational and text filters
  "/api/books?authorId=1",
  "/api/books?authorId=2",
  "/api/books?countryId=1",
  "/api/books?titleSearch=la",
  "/api/books?titleSearch=vida",

  // Books — numeric range filters
  "/api/books?minScore=7",
  "/api/books?maxScore=5",
  "/api/books?minScore=6&maxScore=9",
  "/api/books?minPages=200",
  "/api/books?maxPages=150",
  "/api/books?minPages=150&maxPages=500",
  "/api/books?publicationYearStart=1990&publicationYearEnd=2000",

  // Books — combined filters
  "/api/books?status=COMPLETED&minScore=8&minPages=200",
  "/api/books?statuses=COMPLETED,ABANDONED&authorId=1",

  // Books — detail
  "/api/books/1",
  "/api/books/2",
  "/api/books/28",
  "/api/books/1079",
  "/api/books/1084",

  // Books — reading stats (completed / with sessions / abandoned / reading)
  "/api/books/1079/stats",
  "/api/books/1080/stats",
  "/api/books/1081/stats",
  "/api/books/1/stats",
  "/api/books/28/stats",
  "/api/books/1084/stats",

  // Authors and countries
  "/api/authors",
  "/api/authors?nameLike=Von",
  "/api/authors?nameLike=ma",
  "/api/countries",
  "/api/countries?nameLike=Arg",
  "/api/countries?nameLike=a",

  // Reference data
  "/api/book-types",
  "/api/genres",

  // KPIs
  "/api/kpis/global",
  "/api/kpis/global?date_from=2026-01-01T00:00:00.000Z",
  "/api/kpis/global?date_from=2026-01-01T00:00:00.000Z&date_to=2026-12-31T23:59:59.000Z",
  "/api/kpis/annual?year=2026",

  // Reading sessions
  "/api/reading-sessions/recent",
];
