/**
 * ETL table manifest.
 *
 * Tables are listed in foreign-key load order: a table only appears after
 * every table its foreign keys reference. `columns` is the canonical column
 * list shared by extract, load and verify.
 */
export const tables = [
  { name: "Countries", columns: ["id", "name", "iso_code"] },
  {
    name: "BookStatuses",
    columns: ["id", "internal_code", "display_name", "ui_color"],
  },
  { name: "BookTypes", columns: ["id", "name"] },
  { name: "Authors", columns: ["id", "name", "nationality_id"] },
  {
    name: "Books",
    columns: [
      "id",
      "author_id",
      "status_id",
      "title",
      "isbn",
      "total_pages",
      "score",
      "comment",
      "current_reading_cycle",
      "publication_year",
      "book_type_id",
      "synopsis",
    ],
  },
  { name: "Genres", columns: ["id", "name"] },
  { name: "BookGenres", columns: ["book_id", "genre_id"] },
  {
    name: "ReadingSessions",
    columns: [
      "id",
      "book_id",
      "pages_read",
      "occurred_at",
      "created_at",
      "reading_cycle",
      "duration",
    ],
  },
  {
    name: "BookStatusHistory",
    columns: [
      "id",
      "book_id",
      "old_status_id",
      "new_status_id",
      "created_at",
      "reading_cycle",
    ],
  },
  {
    name: "ReaderProfiles",
    columns: [
      "id",
      "version",
      "schema_version",
      "profile_data",
      "semantic_summary",
      "last_updated",
      "last_refresh_reason",
      "tokens_used",
      "important_event_pending",
    ],
  },
];

/** Numeric columns summed during verification (source vs target). */
export const numericColumns = {
  Books: ["total_pages", "score"],
  ReadingSessions: ["pages_read", "reading_cycle", "duration"],
  BookStatusHistory: ["reading_cycle"],
  ReaderProfiles: ["version", "schema_version", "tokens_used"],
};

/** Timestamp columns compared min/max during verification. */
export const timestampColumns = {
  ReadingSessions: ["occurred_at", "created_at"],
  BookStatusHistory: ["created_at"],
  ReaderProfiles: ["last_updated"],
};

/** Identity tables whose sequence must be resequenced after loading explicit ids. */
export const identityTables = [
  "Countries",
  "Authors",
  "BookStatuses",
  "BookTypes",
  "Books",
  "Genres",
  "ReadingSessions",
  "BookStatusHistory",
];
