# API Use Cases – The Reading Vault

## 1. Purpose

This document defines **all allowed use cases** of the API.

Its goal is to:

- Freeze the functional scope of the system
- Prevent AI agents from inventing features or endpoints
- Serve as the single reference for implementing services (use cases)

This document defines **what the system can do**, not **how it is implemented**.

---

## 2. General Rules

- Each use case maps to **exactly one service**
- Services are **atomic and explicit**
- No hidden or implicit use cases are allowed
- All use cases must respect the rules defined in `DOMAIN.md`
- Errors referenced here must already exist in the error system

---

## 3. System Assumptions

- Single-user system
- No authentication or authorization
- All data belongs to the same logical user
- Execution environment: local only

---

## 4. Use Case Classification

Use cases are divided into:

- **Commands**: mutate system state
- **Queries**: read or compute data without mutation

Both are first-class citizens and must be explicitly listed.

---

## 5. Command Use Cases (State Mutations)

### 5.1 CreateBook

**Description**  
Registers a new book in the system. Supports legacy books by allowing initial status specification.

**Input**

- title
- author
- totalPages
- optional metadata (`isbn`, `bookType`, `genres`, `synopsis`, notes)
- **status** (optional) - Initial status for the book. Defaults to WISH_LIST if not provided. Required for legacy books with different initial states.

**Output**

- Book

**Models Involved**

- Book

**Errors**

- DuplicateISBNError
- InvalidInitialStateError

**Business Rules**

- New books without status default to WISH_LIST
- Legacy books can be created with any valid status (WISH_LIST, READING, COMPLETED, ABANDONED)
- When status is provided, it must be a valid BookStatus enum value
- Initial status COMPLETED or ABANDONED may require score (enforced at domain level)
- `bookType` is a single editorial classification (0..1 relation, predefined: Novel, Memoir, Anthology, Short-Story Collection, Poetry, Non-Fiction, Biography, Essay Collection, Self-Help, History)
- `genres` are stored in a normalized relation (`Genres` + `BookGenres`) while the API contract remains `string[] | null`
- `synopsis` maximum length is 4000 characters
- All three metadata fields (`bookType`, `genres`, `synopsis`) are optional and can be user-entered or AI-suggested before save

**Transactional**

- Yes

---

### 5.2 LogReadingSession

**Description**  
Logs a reading session within an active reading cycle.

**Input**

- bookId
- date
- pagesRead
- optional duration

**Output**

- ReadingSession

**Models Involved**

- Book
- ReadingCycle
- ReadingSession

**Errors**

- BookNotFoundError
- BookClosedError
- ImmutableSessionError
- InvalidStateTransitionError

**Transactional**

- Yes

**Note**  
Reading cycles are automatically managed as a side effect of LogReadingSession:

- `WISH_LIST → READING` when the first session is logged
- `READING → PENDING_SCORE` when total pages are reached for books with `totalPages`
- `COMPLETED → READING` when a re-read session starts, incrementing the reading cycle
- `ABANDONED` and `PENDING_SCORE` books cannot accept new sessions

---

### 5.3 ReviewBook

**Description**  
Transitions a `PENDING_SCORE` book to `COMPLETED` or `ABANDONED` with a mandatory score.

**Input**

```typescript
{
  bookId: number,
  targetStatus: "COMPLETED" | "ABANDONED",
  score: number,
  comment?: string
}
```

**Output**

- Book

**Models Involved**

- Book
- BookStatusHistory

**Errors**

- NotFoundError
- MissingScoreError
- InvalidStateTransitionError

**Business Rules**

- Review is valid only from `PENDING_SCORE`
- Score is mandatory
- Target status must be `COMPLETED` or `ABANDONED`

**Transactional**

- Yes

---

### 5.4 RequestBookReview

**Description**  
Transitions a `READING` book to `PENDING_SCORE` when the user wants to close the reading cycle manually.

**Input**

```typescript
{
  bookId: number;
}
```

**Output**

- Book

**Models Involved**

- Book
- BookStatusHistory

**Errors**

- NotFoundError
- InvalidStateTransitionError

**Business Rules**

- Valid only from `READING`
- Does not assign score or final status

**Transactional**

- Yes

---

### 5.5 ReopenBook

**Description**  
Transitions an `ABANDONED` book back to `READING` and starts a new reading cycle.

**Input**

```typescript
{
  bookId: number;
}
```

**Output**

- Book

**Models Involved**

- Book
- BookStatusHistory

**Errors**

- NotFoundError
- InvalidStateTransitionError

**Business Rules**

- Valid only from `ABANDONED`
- Increments reading cycle

**Transactional**

- Yes

---

### 5.6 UpdateReadingSession

**Description**  
Edits the pages read and/or occurrence date of an existing reading session in the active reading cycle.

**Input**

```typescript
{
  sessionId: number,
  pagesRead?: number,        // > 0 when provided
  occurredAt?: Date          // ISO instant, must be <= server NOW
}
```

At least one of `pagesRead` or `occurredAt` must be provided.

**Output**

- ReadingSession

**Models Involved**

- ReadingSession
- Book
- BookStatusHistory

**Errors**

- NotFoundError
- BadRequestError
- ImmutableSessionError

**Business Rules**

- Sessions from finalized cycles (`readingCycle < currentReadingCycle`) are immutable
- `occurredAt` cannot be in the future
- Edited `pagesRead` revalidates that the cycle total does not exceed `totalPages`
- Editing pages of a `READING` book that reaches `totalPages` transitions it to `PENDING_SCORE` with a history entry
- `PENDING_SCORE` is a review state and does not revert to `READING` on edit (DOMAIN.md 8.1)
- `COMPLETED` and `ABANDONED` are never changed by a session edit

**Transactional**

- Yes (ReadingSessions, Books, BookStatusHistory)

---

### 5.7 CreateReadingRoute

**Description**  
Creates an ACTIVE yearly reading route. Only one active route is allowed per year.

**Input**

```typescript
{
  name: string, // 1-150 chars
  year: number // 1000-9999
}
```

**Output**

- ReadingRoute

**Models Involved**

- ReadingRoute

**Errors**

- ConflictError (an active route already exists for the year)

**Business Rules**

- Route starts in ACTIVE status
- Only one ACTIVE route per year

**Transactional**

- Yes (ReadingRoutes)

---

### 5.8 UpdateReadingRoute

**Description**  
Renames and/or archives a reading route.

**Input**

```typescript
{
  routeId: number,
  name?: string,
  status?: "ACTIVE" | "ARCHIVED"
}
```

At least one of `name` or `status` must be provided.

**Output**

- ReadingRoute

**Models Involved**

- ReadingRoute

**Errors**

- NotFoundError
- ConflictError (reactivation when another active route exists for the year)

**Business Rules**

- Archived routes can be renamed/archived; reactivation is subject to the one ACTIVE route per year rule

**Transactional**

- Yes (ReadingRoutes)

---

### 5.9 AddReadingRouteItem

**Description**  
Adds an existing book to a reading route for a planned month.

**Input**

```typescript
{
  routeId: number,
  bookId: number,
  plannedMonth: number, // 1-12
  position?: number, // >= 0; appended to the month when omitted
  note?: string, // optional, <= 1000 chars
  skipped?: boolean
}
```

**Output**

- ReadingRouteItem

**Models Involved**

- ReadingRoute
- ReadingRouteItem
- Book

**Errors**

- NotFoundError (route or book not found)
- ReadingRouteArchivedError
- DuplicateRouteBookError

**Business Rules**

- Route must be ACTIVE
- Book must exist
- A book can appear only once per route
- Position defaults to the next position within the planned month

**Transactional**

- Yes (ReadingRouteItems)

---

### 5.10 UpdateReadingRouteItem

**Description**  
Reschedules, reorders, annotates or skips an item in a reading route.

**Input**

```typescript
{
  itemId: number,
  plannedMonth?: number,
  position?: number,
  note?: string | null,
  skipped?: boolean
}
```

At least one field must be provided; `note: null` clears the note.

**Output**

- ReadingRouteItem

**Models Involved**

- ReadingRoute
- ReadingRouteItem

**Errors**

- NotFoundError (item or route not found)
- ReadingRouteArchivedError

**Business Rules**

- Route must be ACTIVE
- Item state and pages read remain derived from the linked book and its sessions

**Transactional**

- Yes (ReadingRouteItems)

---

### 5.11 RemoveReadingRouteItem

**Description**  
Removes a book from its reading route without touching the book or its reading sessions.

**Input**

```typescript
{
  itemId: number;
}
```

**Output**

- `{ id: number, removed: true }`

**Models Involved**

- ReadingRoute
- ReadingRouteItem

**Errors**

- NotFoundError (item or route not found)
- ReadingRouteArchivedError

**Business Rules**

- Route must be ACTIVE
- Deleting a plan item never deletes the book or its sessions

**Transactional**

- Yes (ReadingRouteItems)

---

## 6. Query Use Cases (Read-Only)

### 6.1 Standard Query Patterns

All query use cases follow these conventions:

#### Pagination Standard

```typescript
PaginationInput = {
  page: number, // 1-indexed, default: 1
  limit: number, // default: 20, max: 100
};

PaginationOutput = {
  total: number, // Total records matching filters
  page: number, // Current page
  limit: number, // Records per page
  totalPages: number, // Calculated: ceil(total / limit)
};
```

#### Filtering Standard

```typescript
FilterInput = {
  field: value       // Exact match
  field_in: [values] // IN operator
  field_like: string // LIKE operator (case-insensitive)
  field_gte: value   // Greater than or equal
  field_lte: value   // Less than or equal
}
```

#### Sorting Standard

```typescript
SortInput = {
  field: "field_name",
  order: "asc" | "desc", // default: 'asc'
};
```

#### Performance Expectations

| Operation                        | Target  | Max Acceptable |
| -------------------------------- | ------- | -------------- |
| By ID lookup                     | < 10ms  | < 50ms         |
| Filtered list (< 100 records)    | < 50ms  | < 200ms        |
| Filtered list (100-1000 records) | < 200ms | < 500ms        |
| Aggregations/KPIs                | < 500ms | < 1000ms       |

---

### 6.2 GetBooks

**Description**  
Returns all registered books with their current status, with support for filtering, sorting, and pagination.

**Input**

```typescript
{
  // Filters (all optional)
  filters?: {
    status_in?: BookStatus[],          // Filter by one or more statuses
    author_id?: number,                // Filter by author ID
    title_like?: string,               // Partial title match (case-insensitive)
    has_isbn?: boolean,                // true = only books with ISBN, false = only without
    score_gte?: number,                // Minimum score (0.0-10.0)
    score_lte?: number                 // Maximum score (0.0-10.0)
  },

  // Sorting (optional)
  sort?: {
    field: 'title' | 'created_at' | 'status' | 'score',
    order: 'asc' | 'desc'              // default: 'asc'
  },

  // Pagination (optional)
  pagination?: {
    page: number,                      // default: 1
    limit: number                      // default: 20, max: 100
  }
}
```

**Output**

```typescript
{
  books: Book[],                       // Array of book entities
  pagination: {
    total: number,
    page: number,
    limit: number,
    totalPages: number
  }
}

// Book entity structure
Book = {
  id: number,
  title: string,
  isbn: string | null,
  bookType: string | null,
  genres: string[] | null,
  synopsis: string | null,
  author: {
    id: number,
    name: string,
    nationality: string | null
  },
  total_pages: number | null,
  status: BookStatus,                  // WISH_LIST, READING, COMPLETED, ABANDONED
  current_reading_cycle: number,
  pages_read_total: number,
  score: number | null,                // 0.0-10.0
  comment: string | null,
  created_at: Date
}
```

**Models Involved**

- Book
- Author

**Errors**

- BadRequestError (invalid pagination, invalid filter values)

**Transactional**

- No

**Performance Target**

- < 200ms for up to 1000 books

**Caching Strategy**

- No cache (always fetch fresh data)

---

### 6.3 GetBookById

**Description**  
Returns detailed information about a single book, including reading statistics for the current cycle.

**Input**

```typescript
{
  bookId: number;
}
```

**Output**

```typescript
{
  book: BookDetails
}

// BookDetails structure
BookDetails = {
  id: number,
  title: string,
  isbn: string | null,
  bookType: string | null,
  genres: string[] | null,
  synopsis: string | null,
  author: {
    id: number,
    name: string,
    nationality: string | null
  },
  total_pages: number | null,
  status: BookStatus,
  current_reading_cycle: number,
  pages_read_total: number,
  pages_read_in_current_cycle: number,
  score: number | null,
  comment: string | null,
  created_at: Date,

  // Current cycle statistics
  current_cycle_stats: {
    sessions_count: number,
    first_session_date: Date | null,
    last_session_date: Date | null,
    days_elapsed: number,
    velocity: number | null,          // pages/day
    estimated_completion: Date | null  // null if total_pages is null
  },

  // Reading history
  reading_cycles: ReadingCycleSummary[]
}

ReadingCycleSummary = {
  cycle_number: number,
  status: BookStatus,
  sessions_count: number,
  total_pages_read: number,
  first_session: Date,
  last_session: Date,
  duration_days: number
}
```

**Models Involved**

- Book
- Author
- ReadingSession

**Errors**

- NotFoundError (book ID does not exist)

**Transactional**

- No

**Performance Target**

- < 100ms

**Caching Strategy**

- No cache

---

### 6.4 GetAuthors

**Description**  
Returns all registered authors in the system, sorted alphabetically, with optional text filtering.

**Input**

```typescript
{
  // Filters (optional)
  filters?: {
    name_like?: string               // Partial name match (case-insensitive)
  }
}
```

**Output**

```typescript
{
  authors: Author[]
}

// Author entity structure
Author = {
  id: number,
  name: string,
  nationality: string | null         // Country name or NULL
}
```

**Models Involved**

- Author

**Errors**

- None (empty array if no results)

**Transactional**

- No

**Performance Target**

- < 50ms for up to 1000 authors

**Caching Strategy**

- No cache (catalog data changes infrequently)

**Sorting**

- Always alphabetically by name (ASC)

---

### 6.5 GetCountries

**Description**  
Returns all available countries/nationalities in the system, sorted alphabetically, with optional text filtering.

**Input**

```typescript
{
  // Filters (optional)
  filters?: {
    name_like?: string               // Partial name match (case-insensitive)
  }
}
```

**Output**

```typescript
{
  countries: Country[]
}

// Country entity structure
Country = {
  id: number,
  name: string
}
```

**Models Involved**

- Country

**Errors**

- None (empty array if no results)

**Transactional**

- No

**Performance Target**

- < 50ms for up to 500 countries

**Caching Strategy**

- No cache (catalog data changes infrequently)

**Sorting**

- Always alphabetically by name (ASC)

---

### 6.6 GetReadingSessions

**Description**  
Returns reading sessions for a given book or date range, with filtering, sorting, and pagination support.

**Input**

```typescript
{
  // Filters (at least one required)
  filters: {
    book_id?: number,                  // Filter by book
    reading_cycle?: number,            // Filter by cycle (requires book_id)
    date_from?: Date,                  // Sessions on or after this date
    date_to?: Date,                    // Sessions on or before this date
    pages_read_gte?: number,           // Minimum pages read
    pages_read_lte?: number            // Maximum pages read
  },

  // Sorting (optional)
  sort?: {
    field: 'occurred_at' | 'pages_read' | 'created_at',
    order: 'asc' | 'desc'              // default: 'desc' (newest first)
  },

  // Pagination (optional)
  pagination?: {
    page: number,                      // default: 1
    limit: number                      // default: 50, max: 200
  }
}
```

**Output**

```typescript
{
  sessions: ReadingSession[],
  pagination: {
    total: number,
    page: number,
    limit: number,
    totalPages: number
  },

  // Summary statistics for filtered sessions
  summary: {
    total_pages_read: number,
    total_sessions: number,
    average_pages_per_session: number,
    date_range: {
      first: Date,
      last: Date
    }
  }
}

ReadingSession = {
  id: number,
  book_id: number,
  book_title: string,                  // Denormalized for convenience
  reading_cycle: number,
  pages_read: number,
  duration: number | null,             // minutes
  occurred_at: Date,
  created_at: Date
}
```

**Models Involved**

- ReadingSession
- Book

**Errors**

- BadRequestError (no filters provided, invalid date range)
- NotFoundError (book_id provided but does not exist)

**Transactional**

- No

**Performance Target**

- < 200ms for up to 1000 sessions

**Caching Strategy**

- No cache

---

### 6.7 GetBookReadingSessions

**Description**  
Lists all reading sessions of a single book, newest first, so they can be inspected or corrected.

**Input**

```typescript
{
  bookId: number;
}
```

**Output**

- ReadingSession[] (newest first)

**Models Involved**

- Book
- ReadingSession

**Errors**

- NotFoundError (book not found)

**Transactional**

- No (read-only)

---

### 6.8 GetReadingRoute

**Description**  
Returns a reading route with its planned items and derived progress. Without a route id it returns the active route for a year, or the latest active route when year is omitted.

**Input**

```typescript
{
  routeId?: number,
  year?: number
}
```

**Output**

- ReadingRoute (with items and derived progress) or `null` when no active route exists

**Models Involved**

- ReadingRoute
- ReadingRouteItem

**Errors**

- NotFoundError (when routeId is provided and the route does not exist)

**Transactional**

- No (read-only)

**Business Rules**

- Item states and progress are derived from the linked Books and ReadingSessions
- The route never duplicates reading progress in the database

---

## 7. KPI & Metrics Use Cases

KPIs are implemented as **explicit use cases** to avoid duplicated logic.

---

### 7.1 CalculateReadingKPIs

**Description**  
Calculates global reading metrics across all books and cycles for a given time period.

**Input**

```typescript
{
  // Date range (optional)
  filters?: {
    date_from?: Date,                  // default: account creation date
    date_to?: Date                     // default: now
  }
}
```

**Output**

```typescript
{
  kpis: GlobalReadingKPIs,
  period: {
    from: Date,
    to: Date,
    days: number
  }
}

GlobalReadingKPIs = {
  // Volume metrics
  total_books: number,                 // Total books in library
  books_completed: number,             // Books with status = COMPLETED
  books_in_progress: number,           // Books with status = READING
  books_abandoned: number,             // Books with status = ABANDONED

  // Reading activity
  total_sessions: number,              // Total reading sessions (all books/statuses)
  total_pages_read: number,            // Cumulative pages across all sessions

  // Averages
  average_pages_per_session: number,   // total_pages_read / total_sessions
  average_sessions_per_day: number,    // total_sessions / period.days
  average_pages_per_day: number,       // total_pages_read / period.days

  // Velocity & consistency
  current_streak: number,              // Consecutive days with at least 1 session (all books/statuses)
  longest_streak: number,              // Max consecutive days in period
  reading_days: number,                // Days with at least 1 session
  consistency_rate: number,            // reading_days / period.days (0.0-1.0)

  // Completion metrics
  completion_rate: number,             // books_completed / (total_books - wish_list)
  average_days_to_complete: number,    // Average cycle duration for completed books

  // Score analytics
  average_score: number | null,        // Average score across rated COMPLETED + ABANDONED books
  books_rated: number                  // Count of rated COMPLETED + ABANDONED books
}
```

**Metric Scope Rules (Mandatory)**

- Reading activity metrics (`total_sessions`, `total_pages_read`, `average_pages_per_session`, `average_sessions_per_day`, `average_pages_per_day`, `current_streak`, `longest_streak`, `reading_days`, `consistency_rate`) MUST use all reading sessions, regardless of current book status.
- Completion metrics and insights (`books_completed`, `completion_rate`, `average_days_to_complete`, `library_insights`) MUST use COMPLETED books semantics.
- Score analytics (`average_score`, `books_rated`) MUST use rated books in status COMPLETED or ABANDONED only.

**Models Involved**

- Book
- ReadingSession

**Errors**

- BadRequestError (invalid date range: from > to)

**Transactional**

- No

**Performance Target**

- < 500ms for up to 10,000 sessions

**Caching Strategy**

- Cache for 5 minutes (sliding window)
- Invalidate on any book or session mutation

---

### 7.2 GetBookReadingStats

**Description**  
Calculates detailed reading statistics for a specific book, including cycle-by-cycle breakdown.

**Input**

```typescript
{
  bookId: number;
}
```

**Output**

```typescript
{
  book: {
    id: number,
    title: string,
    status: BookStatus,
    current_cycle: number
  },

  overall_stats: {
    total_pages_read: number,          // Across all cycles
    total_sessions: number,            // Across all cycles
    total_cycles: number,              // Number of reading cycles
    first_session: Date | null,
    last_session: Date | null,
    score: number | null
  },

  current_cycle_stats: {
    cycle_number: number,
    pages_read: number,
    sessions_count: number,
    first_session: Date | null,
    last_session: Date | null,
    days_elapsed: number,
    velocity: number | null,           // pages/day for current cycle
    velocity_7d: number | null,        // 7-day moving average
    velocity_30d: number | null,       // 30-day moving average
    estimated_completion: Date | null, // null if total_pages is null
    progress_percent: number | null    // pages_read / total_pages * 100
  },

  cycle_history: ReadingCycleStats[]   // Historical cycles
}

ReadingCycleStats = {
  cycle_number: number,
  pages_read: number,
  sessions_count: number,
  first_session: Date,
  last_session: Date,
  duration_days: number,
  average_velocity: number,            // pages_read / duration_days
  completed: boolean,                  // Did this cycle finish the book?
  completion_date: Date | null
}
```

**Models Involved**

- Book
- ReadingSession

**Errors**

- NotFoundError (book ID does not exist)

**Transactional**

- No

**Performance Target**

- < 200ms

**Caching Strategy**

- Cache for 5 minutes per book
- Invalidate on session creation for this book

---

## 8. Reader Profile Use Cases (AI Context)

**Purpose:** Internal profile aggregation for AI-powered recommendations

### 8.1 GetReaderProfile

**Description**  
Provides dual representation (structured + semantic) of reader preferences and patterns for AI recommendation services. Internal use only - not exposed as REST endpoint.

**Input**

```typescript
{
} // No input - singleton profile (single-user system)
```

**Output**

```typescript
{
  id: 1,                                    // Always 1 (singleton)
  version: number,                          // Incremental version
  schema_version: number,                   // 1 = MVP, 2 = Complete
  profile_data: ReaderProfile,              // Structured JSON
  semantic_summary: string | null,          // OpenAI-generated narrative
  last_updated: Date,
  last_refresh_reason: string,              // Audit: event that triggered refresh
  tokens_used: number | null,               // OpenAI cost tracking
  important_event_pending: boolean          // True when complete/abandon happened after last refresh
}

// MVP Profile Structure (schema_version: 1)
ReaderProfile = {
  version: number,
  schemaVersion: 1,

  statistics: {
    totalBooks: number,
    completedBooks: number,
    booksInProgress: number,
    abandonedBooks: number,
    wishListBooks: number,
    completionRate: number,                 // 0.0-1.0
    booksRated: number,
    avgScore: number | null                 // 0.0-10.0 (only completed books)
  },

  topAuthors: Array<{                       // Top 5 by simple book count
    name: string,
    nationality: string,
    bookCount: number,                      // Total books (all statuses)
    avgScore: number | null                 // Avg score from completed books
  }>,

  topCountries: Array<{                     // Top 3 by book count
    name: string,
    bookCount: number
  }>,

  favoriteBooks: Array<{                    // Books with score >= 8
    title: string,
    author: string,
    score: number
  }>,

  metadataSignals: {
    topBookTypes: Array<{ name: string, count: number }>,
    topGenres: Array<{ name: string, count: number }>,
    synopsisThemes: string[]
  },

  abandonedBooks: Array<{                   // For recommendation avoidance
    title: string,
    author: string,
    nationality: string
  }>,

  generatedAt: Date
}
```

**Models Involved**

- Book
- Author
- Country
- BookStatus

**Errors**

- None on profile query itself
- For recommendations, profile unavailability due to minimum rule returns `ReaderProfileMinimumBooksError`

**Transactional**

- No (read-only aggregation)

**Refresh Strategy**

**Important events (record only):**

- Book completed (`book_completed` event)
- Book abandoned (`book_abandoned` event)

These events set `important_event_pending = true` and do not trigger immediate refresh.

**Refresh occurs only in recommendations flow if both are true:**

- `last_updated` > 24 hours
- `important_event_pending = true`

After refresh, `important_event_pending` is reset to `false`.

**Removed trigger:** `top_authors_changed` is no longer an event trigger.

### Profile Creation Preconditions

- Profile can be created only when `completedBooks + abandonedBooks >= 5`
- Startup behavior:
  - If profile exists: do nothing
  - If profile does not exist and minimum rule is met: create profile
  - If profile does not exist and minimum rule is not met: do not create profile

### Recommendation Preconditions

- Recommendations require existing profile
- If profile is missing and minimum rule is met, system creates profile on demand and continues
- If minimum rule is not met, recommendations fail with clear domain error

**OpenAI Integration**

- Model: `gpt-3.5-turbo`
- Temperature: `0.4` (deterministic)
- Max tokens: `500` for profile summary generation
- Timeout: `15 seconds`
- Graceful degradation: `semantic_summary` can be `null` if OpenAI unavailable

**Performance Target**

- Profile read: < 50ms
- Profile calculation: < 500ms
- Semantic generation: < 3s (OpenAI latency)
- Total refresh: < 4s

**Cost Estimates**

- ~$0.001-0.002 USD per profile refresh
- ~3 refreshes/month for typical usage
- Monthly cost: < $0.01 USD

**Schema Evolution**

- `schemaVersion: 1` = MVP (basic preferences)
- `schemaVersion: 2` = Complete (adds author affinity, implicit signals, reading activity - Phase 2)

**Phase 2 Additions (Future):**

When implementing Phase 2 (Complete profile), the following sections will be added:

- `topAuthors[]`: Enhanced with `affinity` score using formula: `(completed × 2 + reading) - (abandoned × 1.5)`
- `implicitSignals`: `avgDaysUntilAbandon`, `deepEngagementBooks`, `lowInterestBooks`
- `readingActivity`: `totalSessions`, `currentStreak`, `consistencyRate`, `avgPagesPerDay`
- `metadata`: Inferred preferences (languages, publication decades, book length)

---

## 9. Explicitly Forbidden Use Cases

The following operations **must not exist**, even if they seem intuitive:

- Updating a book's total pages after creation
- Deleting reading sessions (editing current-cycle sessions is covered by 5.6 UpdateReadingSession)
- Reopening a completed or abandoned book automatically
- Modifying historical reading data
- Bulk-importing books or sessions
- Partial completion of a book without score

If a new use case is required, it must be:

- Explicitly added to this document
- Approved by a human

---

## 10. AI Query Use Cases

### 10.1 RecommendBooks

**Description**  
Generates on-demand recommendations using the reader profile semantic summary as the primary AI input.

**Input**

```typescript
{
}
```

**Output**

```typescript
{
  recommendations: Array<{
    title: string,
    author: string,
    synopsis: string,
    compatibilityScore: number,
    reasoning: string
  }>,
  tokensUsed: number,
  generatedAt: string,
  inputMode: "semantic" | "structured"
}
```

**Errors**

- ReaderProfileMinimumBooksError
- OpenAIUnavailableError
- OpenAITimeoutError
- OpenAIRateLimitError

### 10.2 AnalyzeBookSynergy

**Description**  
Analyzes how well a specific book fits the current reader profile.

**Input**

```typescript
{
  bookId: number;
}
```

**Output**

```typescript
{
  book: {
    id: number,
    title: string,
    author: { id: number, name: string }
  },
  compatibility: {
    score: number,
    label: "low" | "moderate" | "high" | "very_high",
    reasoning: string,
    positiveSignals: string[],
    cautionSignals: string[]
  },
  tokensUsed: number,
  generatedAt: string,
  inputMode: "semantic" | "structured"
}
```

**Errors**

- NotFoundError
- ReaderProfileMinimumBooksError
- OpenAIUnavailableError
- OpenAITimeoutError
- OpenAIRateLimitError

### 10.3 AnalyzeAuthorSynergy

**Description**  
Analyzes how well a specific author fits the current reader profile.

**Input**

```typescript
{
  authorId: number;
}
```

**Output**

```typescript
{
  author: {
    id: number,
    name: string,
    nationality: string | null
  },
  compatibility: {
    score: number,
    label: "low" | "moderate" | "high" | "very_high",
    reasoning: string,
    positiveSignals: string[],
    cautionSignals: string[]
  },
  tokensUsed: number,
  generatedAt: string,
  inputMode: "semantic" | "structured"
}
```

**Errors**

- NotFoundError
- ReaderProfileMinimumBooksError
- OpenAIUnavailableError
- OpenAITimeoutError
- OpenAIRateLimitError

## 11. Agent Rules

AI agents:

- Must implement only use cases listed here
- Must not merge or split use cases without approval
- Must not infer new behaviors from similar systems
- Must report ambiguities instead of guessing

---

## 12. References

- DOMAIN.md
- ARCHITECTURE.md
- ERRORS.md
- AGENTS.md
