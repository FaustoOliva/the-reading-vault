---
name: api-repositories
description: Rules for implementing repository pattern for data persistence in the API.
---

## Scope

This skill applies when:

- Creating new repositories
- Modifying existing repositories
- Implementing data persistence operations
- Translating between database and domain entities

---

## Source of Truth

Repository implementation rules are defined in:

1. ARCHITECTURE.MD (layer responsibilities)
2. EXECUTION_CONTRACT.md (transaction rules)
3. This skill (implementation patterns)

---

## Repository Responsibilities

Repositories MUST:

- Handle data persistence operations
- Translate DB records into domain entities
- Accept transaction/session as parameter when needed
- Return domain entities (Book, ReadingSession, etc.)

Repositories MUST NOT:

- Contain business logic
- Know about HTTP status codes or errors
- Validate input (validation is in controllers)
- Create or manage transactions (services manage transactions)

---

## File Structure

**Location:** `packages/api/infraestructure/repositories/`

**Naming Convention:**

- File: `<entity>Repository.js` (camelCase)
- Class: `<Entity>Repository` (PascalCase)

**Example:**

```
infraestructure/
  repositories/
    bookRepository.js        ← BookRepository class
    authorRepository.js      ← AuthorRepository class
```

---

## Database Client Contract

Persistence goes through the `DatabaseClient` port (PostgreSQL adapter in
`infraestructure/database/postgresClient.js`):

- `databaseClient.query(sql, params)` → `{ rows, rowCount }`
- `tx.query(sql, params)` → same shape, inside a transaction callback
- SQL uses named `@param` placeholders; the adapter compiles them to `$n`.
- Params are a plain object `{ name: value }`. There are no type objects (`sql.Int`, etc.).
- Result rows are keyed by SQL column names. PostgreSQL folds unquoted identifiers to
  lowercase, so **quote every camelCase alias**: `AS "bookCount"`.
- `COUNT(*)`/`SUM(int)`/`numeric` come back as JS numbers via type parsers.

---

## Repository Pattern (Current Implementation)

### Constructor

**Rule:** Accept database client in constructor.

```javascript
export class BookRepository {
  constructor(databaseClient) {
    this.databaseClient = databaseClient;
  }
}
```

### Transaction Handling Patterns

**Read operations (no transaction):**

```javascript
// ✅ Read operation - always outside transaction
async getById(bookId) {
  const result = await this.databaseClient.query(
    "SELECT * FROM Books WHERE id = @bookId",
    { bookId },
  );

  if (result.rows.length === 0) return null;
  return Book.fromDatabase(result.rows[0]);
}

async getTotalPagesInCycle(bookId, cycle) {
  const result = await this.databaseClient.query(
    "SELECT COALESCE(SUM(pages_read), 0) as total FROM ReadingSessions WHERE book_id = @bookId AND reading_cycle = @cycle",
    { bookId, cycle },
  );

  return result.rows[0].total;
}
```

**Write operations (transaction required):**

```javascript
// ✅ Write operations always require transaction
async create(data, transaction) {
  const result = await transaction.query(
    `INSERT INTO Books (title, author_id, status_id)
     VALUES (@title, @authorId, @statusId)
     RETURNING *`,
    { title: data.title, authorId: data.authorId, statusId: data.statusId },
  );

  return Book.fromDatabase(result.rows[0]);
}

async updateStatus(bookId, newStatus, currentCycle, transaction) {
  await transaction.query(
    `UPDATE Books
     SET status_id = (SELECT id FROM BookStatuses WHERE internal_code = @newStatus),
         current_reading_cycle = @cycle
     WHERE id = @bookId`,
    { bookId, newStatus, cycle: currentCycle },
  );
}
```

**Rule:** Repositories NEVER manage transactions. Services open them with
`databaseClient.withTransaction(async (transaction) => { ... })`.

---

## Entity Translation

**Rule:** Use `fromDatabase()` factory method to create domain entities.

```javascript
// ✅ CORRECT: Return domain entity
async getById(bookId) {
  const result = await this.databaseClient.query(query, { bookId });

  if (result.rows.length === 0) {
    return null;
  }

  return Book.fromDatabase(result.rows[0]);
}

// ❌ WRONG: Return raw DB record
async getById(bookId) {
  const result = await this.databaseClient.query(query, { bookId });
  return result.rows[0]; // NO! Must return domain entity
}
```

---

## Query Building

### Simple Queries

**Rule:** Use inline SQL for simple queries. PostgreSQL dialect: `LIMIT n`,
`RETURNING *`, `LEFT JOIN LATERAL (...) ON true`, `ILIKE` for case-insensitive
search, `now()` for current timestamp.

```javascript
async getById(bookId) {
  const query = `
    SELECT b.id, b.title, b.isbn, a.name as author_name
    FROM Books b
    INNER JOIN Authors a ON b.author_id = a.id
    WHERE b.id = @bookId
  `;

  const result = await this.databaseClient.query(query, { bookId });
}
```

### Complex Queries (OCP Pattern)

**Rule:** Use QueryBuilder for queries with dynamic filters.

```javascript
// ✅ CORRECT: Delegate to QueryBuilder
async getAll(filters = {}, pagination = { page: 1, limit: 10 }) {
  const queryBuilder = new BookQueryBuilder();

  if (filters.status) {
    queryBuilder.withStatus(filters.status);
  }

  if (filters.authorId) {
    queryBuilder.withAuthorId(filters.authorId);
  }

  queryBuilder.paginate(pagination.page, pagination.limit);

  const selectQuery = queryBuilder.buildSelectQuery();
  const countQuery = queryBuilder.buildCountQuery();
  const params = queryBuilder.getParams();

  const [dataResult, countResult] = await Promise.all([
    this.databaseClient.query(selectQuery, params),
    this.databaseClient.query(countQuery, params),
  ]);

  return dataResult.rows.map((record) => Book.fromDatabase(record));
}
```

---

## Error Handling

**Rule:** Let database errors propagate to service layer.

```javascript
// ✅ CORRECT: Don't catch DB errors in repository
async create(data, transaction) {
  const result = await transaction.query(query, {
    title: data.title,
  });
  // Database errors (UNIQUE constraint, FK violation) propagate naturally
  return Book.fromDatabase(result.rows[0]);
}

// ❌ WRONG: Catching and translating in repository
async create(data, transaction) {
  try {
    const result = await transaction.query(query, { title: data.title });
    return Book.fromDatabase(result.rows[0]);
  } catch (error) {
    if (error.code === "23505") {
      throw new ConflictError("Duplicate"); // NO! Service handles this
    }
  }
}
```

**Note:** Services translate database errors to domain/HTTP errors.

---

## Parallel Queries Optimization

**Rule:** Use `Promise.all` for independent queries.

```javascript
// ✅ CORRECT: Parallel queries
async getAll(filters, pagination) {
  const params = queryBuilder.getParams();
  const [dataResult, countResult] = await Promise.all([
    this.databaseClient.query(selectQuery, params),
    this.databaseClient.query(countQuery, params),
  ]);
  // ...
}
```

---

## Return Value Conventions

| Operation              | Return Type      | Null Behavior       |
| ---------------------- | ---------------- | ------------------- |
| `getById(id)`          | `Entity \| null` | null if not found   |
| `getAll(filters)`      | `Entity[]`       | Empty array if none |
| `create(data, tx)`     | `Entity`         | Never null          |
| `update(id, data, tx)` | `void`           | Throws if not found |
| `delete(id, tx)`       | `void`           | Throws if not found |

---

## Documentation Template

**Rule:** Every repository file MUST have this header comment.

```javascript
/**
 * <Entity>Repository
 * Handles data persistence operations for <Entity> entity
 *
 * Responsibilities:
 * - Query <entities> from database
 * - Translate DB records into <Entity> domain entities
 * - [Additional responsibilities]
 *
 * Rules:
 * - No business logic
 * - No HTTP concerns
 * - Receives DB session/transaction explicitly when needed
 */
```

---

## Prohibited Practices

❌ Creating or managing transactions  
❌ Business logic or domain rules  
❌ Throwing HTTP errors (NotFoundError, ConflictError)  
❌ Input validation  
❌ Returning raw database records  
❌ Using global database connection  
❌ Mixing sync and async code  
❌ Logging (except critical DB errors)  
❌ Importing `mssql` or `pg` directly in a repository (use the `DatabaseClient` port)

---

## Transaction Handling Pattern (Option C)

**Rule:** Separate methods for standalone reads vs transactional reads. Writes always require transaction.

### Read Operations

**Standalone reads (no transaction):**

```javascript
async getById(id)           // Single record by ID
async getAll(filters)       // Multiple records with filters
async findByIsbn(isbn)      // Find by unique constraint
```

**Transactional reads (within transaction context):**

```javascript
async getByIdInTransaction(id, transaction)
async findByIsbnInTransaction(isbn, transaction)
async getTotalPagesInCycleInTransaction(bookId, cycle, transaction)
```

**When to use transactional reads:**

- Reading data that will be modified in the same transaction
- Need consistent snapshot within transaction isolation level
- Avoiding race conditions on concurrent operations

### Write Operations

**All writes require transaction (mandatory last parameter):**

```javascript
async create(data, transaction)
async update(id, data, transaction)
async updateStatus(id, newStatus, transaction)
async delete(id, transaction)
```

### Parameter Position

**Rule:** Transaction always last parameter.

```javascript
// ✅ CORRECT
async create(data, transaction)
async updateStatus(id, status, cycle, transaction)
async getByIdInTransaction(id, transaction)

// ❌ WRONG
async create(transaction, data)
async updateStatus(transaction, id, status)
```

---

## Expected Outcome

- Predictable repository interface
- Clear transaction boundaries
- Easy to test (mock repositories)
- Domain entities as return types
- Database concerns isolated from business logic

---

## References

- ARCHITECTURE.MD § 4.5 Repositories
- EXECUTION_CONTRACT.md § Transactions
- Existing: `bookRepository.js`, `readingSessionRepository.js`
