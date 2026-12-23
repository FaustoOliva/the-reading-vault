/**
 * Write-path smoke test against the live API.
 *
 * Exercises every transactional use case end to end (create book, log
 * reading session with automatic transitions, manual review request,
 * review, reopen, metadata update) and asserts the resulting API and
 * database state.
 *
 * Mutates the database — run `npm run etl:load --workspace=api` afterwards to
 * restore the pristine ETL dataset.
 *
 * Usage: node test/parity/writes.js
 */
import "dotenv/config";
import assert from "node:assert/strict";
import pg from "pg";
import { startApi, stopApi } from "./harness.js";

const PORT = Number(process.env.PARITY_WRITE_PORT || 4100);

async function request(baseUrl, method, route, body) {
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = text;
  }
  return { status: res.status, body: parsed };
}

function check(label, fn) {
  try {
    fn();
    console.log(`  ✓ ${label}`);
  } catch (error) {
    console.log(`  ✗ ${label}: ${error.message}`);
    throw error;
  }
}

const api = await startApi({ driver: "postgres", port: PORT });
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

try {
  console.log("Write flows:");

  // 1. Create book (new author + new genre + existing country)
  const created = await request(api.baseUrl, "POST", "/api/books", {
    title: "Libro de prueba migración",
    totalPages: 100,
    publicationYear: 2020,
    bookType: "Novela",
    genres: ["Ciencia ficción", "Género de prueba"],
    synopsis: "Sinopsis de prueba",
    author: { name: "Autor de Prueba PG", nationality: "Argentina" },
  });
  check(`POST /api/books -> 201 (got ${created.status})`, () =>
    assert.equal(created.status, 201),
  );
  const bookId = created.body.data.id;
  check("created book starts as WISH_LIST with both genres", () => {
    assert.equal(created.body.data.status, "WISH_LIST");
    assert.equal(created.body.data.author.name, "Autor de Prueba PG");
    assert.equal(created.body.data.author.nationality, "Argentina");
    assert.deepEqual([...created.body.data.genres].sort(), [
      "Ciencia ficción",
      "Género de prueba",
    ]);
  });

  const historyRows = await db.query(
    "SELECT h.reading_cycle, os.internal_code AS old_status, ns.internal_code AS new_status FROM BookStatusHistory h LEFT JOIN BookStatuses os ON os.id = h.old_status_id JOIN BookStatuses ns ON ns.id = h.new_status_id WHERE h.book_id = $1 ORDER BY h.id",
    [bookId],
  );
  check("initial history row NULL -> WISH_LIST", () => {
    assert.equal(historyRows.rows.length, 1);
    assert.equal(historyRows.rows[0].old_status, null);
    assert.equal(historyRows.rows[0].new_status, "WISH_LIST");
  });

  // 2. Log first session: WISH_LIST -> READING
  const s1 = await request(api.baseUrl, "POST", "/api/reading-sessions", {
    bookId,
    pagesRead: 30,
  });
  check(`POST /api/reading-sessions (1) -> 201 (got ${s1.status})`, () =>
    assert.equal(s1.status, 201),
  );
  check("session payload persisted", () => {
    assert.equal(s1.body.data.pagesRead, 30);
    assert.equal(s1.body.data.readingCycle, 1);
    assert.equal(s1.body.data.bookId, bookId);
  });
  let book = await request(api.baseUrl, "GET", `/api/books/${bookId}`);
  check("first session transitions WISH_LIST -> READING", () =>
    assert.equal(book.body.data.book.status, "READING"),
  );

  // 3. Manual review request: READING -> PENDING_SCORE
  const reqReview = await request(
    api.baseUrl,
    "PATCH",
    `/api/books/${bookId}/request-review`,
  );
  check(`PATCH request-review -> 200 (got ${reqReview.status})`, () =>
    assert.equal(reqReview.status, 200),
  );
  check("request-review lands in PENDING_SCORE", () =>
    assert.equal(reqReview.body.data.status, "PENDING_SCORE"),
  );

  // 4. Review PENDING_SCORE -> COMPLETED with score
  const reviewed = await request(
    api.baseUrl,
    "PATCH",
    `/api/books/${bookId}/review`,
    { targetStatus: "COMPLETED", score: 9, comment: "Prueba de reseña" },
  );
  check(`PATCH review -> 200 (got ${reviewed.status})`, () =>
    assert.equal(reviewed.status, 200),
  );
  check("review sets COMPLETED and score", () => {
    assert.equal(reviewed.body.data.status, "COMPLETED");
    assert.equal(reviewed.body.data.score, 9);
    assert.equal(reviewed.body.data.comment, "Prueba de reseña");
  });

  // 5. Log session on COMPLETED book -> new cycle
  const s2 = await request(api.baseUrl, "POST", "/api/reading-sessions", {
    bookId,
    pagesRead: 10,
  });
  check(`POST /api/reading-sessions (2) -> 201 (got ${s2.status})`, () =>
    assert.equal(s2.status, 201),
  );
  check("session on COMPLETED starts cycle 2", () => {
    assert.equal(s2.body.data.readingCycle, 2);
    assert.equal(s2.body.data.pagesRead, 10);
  });
  book = await request(api.baseUrl, "GET", `/api/books/${bookId}`);
  check("COMPLETED book returns to READING on new session", () => {
    assert.equal(book.body.data.book.status, "READING");
    assert.equal(book.body.data.book.current_reading_cycle, 2);
  });

  // 6. Manual review request on the new cycle
  const reqReview2 = await request(
    api.baseUrl,
    "PATCH",
    `/api/books/${bookId}/request-review`,
  );
  check(
    `PATCH request-review (cycle 2) -> 200 (got ${reqReview2.status})`,
    () => assert.equal(reqReview2.status, 200),
  );

  const transitions = await db.query(
    "SELECT os.internal_code AS old_status, ns.internal_code AS new_status, reading_cycle FROM BookStatusHistory h LEFT JOIN BookStatuses os ON os.id = h.old_status_id JOIN BookStatuses ns ON ns.id = h.new_status_id WHERE h.book_id = $1 ORDER BY h.id",
    [bookId],
  );
  check("history records every transition in order", () => {
    assert.deepEqual(
      transitions.rows.map((r) => `${r.old_status}->${r.new_status}`),
      [
        "null->WISH_LIST",
        "WISH_LIST->READING",
        "READING->PENDING_SCORE",
        "PENDING_SCORE->COMPLETED",
        "COMPLETED->READING",
        "READING->PENDING_SCORE",
      ],
    );
  });

  // 7. Reopen an ABANDONED book -> READING, cycle increments
  const reopened = await request(api.baseUrl, "PATCH", "/api/books/28/reopen");
  check(`PATCH reopen -> 200 (got ${reopened.status})`, () =>
    assert.equal(reopened.status, 200),
  );
  check("reopen returns READING with incremented cycle", () => {
    assert.equal(reopened.body.data.status, "READING");
    assert.equal(reopened.body.data.currentReadingCycle, 2);
  });

  // 8. Update metadata (incl. bookType lookup and genres replacement)
  const updated = await request(api.baseUrl, "PUT", "/api/books/78", {
    totalPages: 400,
    bookType: "Novela",
    comment: "Comentario actualizado",
    genres: ["Terror"],
  });
  check(`PUT /api/books/78 -> 200 (got ${updated.status})`, () =>
    assert.equal(updated.status, 200),
  );
  check("metadata update applies fields and replaces genres", () => {
    assert.equal(updated.body.data.totalPages, 400);
    assert.equal(updated.body.data.bookType, "Novela");
    assert.equal(updated.body.data.comment, "Comentario actualizado");
    assert.deepEqual(updated.body.data.genres, ["Terror"]);
  });

  // 9. Invalid transition is rejected by the domain
  const invalid = await request(
    api.baseUrl,
    "PATCH",
    `/api/books/${bookId}/reopen`,
  );
  check(`invalid transition rejected with 4xx (got ${invalid.status})`, () => {
    assert.ok(invalid.status >= 400 && invalid.status < 500);
    assert.equal(invalid.body.status, invalid.status);
    assert.ok(invalid.body.error);
  });

  // 10. Stats endpoint reflects the new sessions
  const stats = await request(api.baseUrl, "GET", `/api/books/${bookId}/stats`);
  check(`GET stats -> 200 (got ${stats.status})`, () =>
    assert.equal(stats.status, 200),
  );
  check("stats aggregate two cycles of sessions", () => {
    assert.equal(stats.body.data.overall_stats.total_sessions, 2);
    assert.equal(stats.body.data.overall_stats.total_pages_read, 40);
    assert.equal(stats.body.data.overall_stats.total_cycles, 2);
  });

  console.log("\nWRITE FLOWS OK");
} catch (error) {
  console.error("\nWRITE FLOWS FAILED:", error.message);
  process.exitCode = 1;
} finally {
  await db.end();
  await stopApi(api.child);
}
