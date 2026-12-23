---
name: api-transactions
description: Rules for managing database transactions in services.
---

## Scope

Applies when implementing services that mutate data or affect multiple tables.

---

## Source of Truth

1. EXECUTION_CONTRACT.md (core transaction rules)
2. DOMAIN.md (business atomicity requirements)
3. This skill (implementation patterns)

---

## Core Rules

**Ownership:** Services control transaction boundaries. Repositories receive the transaction object.

**Services:**

- Use `databaseClient.withTransaction(async (transaction) => { ... })`
- Pass the transaction to repositories
- Return the result of the callback; errors propagate

**Repositories:**

- Receive transaction as parameter
- NEVER create or manage transactions

**Adapter (`DatabaseClient`):**

- Owns the transaction lifecycle: `BEGIN`, `COMMIT`, `ROLLBACK`, client release
- Rolls back automatically when the callback throws

---

## When Required

**Mandatory:**

- Any operation affecting 2+ tables
- Example: LogReadingSession (mutates ReadingSessions, Books, BookStatusHistory)

**Not Required:**

- Read-only queries
- Single-table operations with no side effects

**Rule:** If unsure, use transaction.

---

## Pattern (PostgreSQL / DatabaseClient port)

### Complete Flow

```javascript
export class LogReadingSessionService {
  constructor(
    databaseClient,
    bookRepository,
    sessionRepository,
    historyRepository,
  ) {
    this.databaseClient = databaseClient;
    this.bookRepository = bookRepository;
    this.sessionRepository = sessionRepository;
    this.historyRepository = historyRepository;
  }

  async execute(input) {
    // 1. Read data (BEFORE transaction)
    const book = await this.bookRepository.getById(input.bookId);
    const currentPages = await this.sessionRepository.getTotalPagesInCycle(
      bookId,
      book.cycle,
    );

    // 2. Execute business logic (delegated to domain)
    book.ensureCanAcceptSession();
    const transition = book.calculateTransition(currentPages, pagesRead);

    // 3. Run every write inside a single transaction
    return await this.databaseClient.withTransaction(async (transaction) => {
      const session = await this.sessionRepository.create(data, transaction);

      if (transition.shouldTransition) {
        await this.bookRepository.updateStatus(id, status, cycle, transaction);
        await this.historyRepository.create(history, transaction);
      }

      return session; // committed when the callback resolves
    });
  }
}
```

---

## Lifecycle Steps

### 1. Open the transaction

```javascript
await this.databaseClient.withTransaction(async (transaction) => {
  // ...
});
```

### 2. Operations (Same Transaction)

```javascript
await this.sessionRepository.create(data, transaction);
await this.bookRepository.updateStatus(id, status, cycle, transaction);
await this.historyRepository.create(history, transaction);
```

**Rule:** Pass same `transaction` instance to all repository calls inside the callback.

### 3. Commit

Happens automatically when the callback resolves. Do not call commit manually.

### 4. Rollback (Error)

Happens automatically when the callback throws. The error is re-thrown to the caller.

```javascript
try {
  await this.databaseClient.withTransaction(async (transaction) => {
    await this.repository.create(data, transaction);
  });
} catch (error) {
  // Transaction was already rolled back by the adapter
  throw error; // MUST re-throw
}
```

---

## Error Handling

### Rollback Pattern

```javascript
// CORRECT: let the error escape the callback
await this.databaseClient.withTransaction(async (transaction) => {
  await this.repository.create(data, transaction);
  await this.otherRepository.update(id, transaction);
});

// WRONG: silent catch inside the callback
await this.databaseClient.withTransaction(async (transaction) => {
  try {
    await this.repository.create(data, transaction);
  } catch (error) {
    // Swallowed error: the transaction COMMITS with partial work!
  }
});
```

### Error Translation

Translate outside the callback (or after the rejection), not inside the repository:

```javascript
try {
  await this.databaseClient.withTransaction(async (transaction) => {
    await this.repository.create(data, transaction);
  });
} catch (error) {
  if (error.code === "23505") {
    throw new ConflictError("Duplicate entry");
  }
  throw error;
}
```

`23505` = PostgreSQL unique violation.

---

## Read Operations

**Rule:** Reads happen OUTSIDE transactions.

```javascript
// CORRECT: Pure read use case
export class GetBooksService {
  async execute(filters) {
    return this.bookRepository.getAll(filters); // No transaction
  }
}

// WRONG: Transaction for reads
async execute(filters) {
  await this.databaseClient.withTransaction(async (transaction) => {
    const books = await this.bookRepository.getAll(filters);
    return books; // Unnecessary transaction for a read
  });
}
```

---

## Conditional Writes

```javascript
await this.databaseClient.withTransaction(async (transaction) => {
  const session = await this.sessionRepository.create(data, transaction);

  // Only write if business logic requires
  if (transition.shouldTransition) {
    await this.bookRepository.updateStatus(id, status, cycle, transaction);
    await this.historyRepository.create(history, transaction);
  }

  return session; // All or nothing
});
```

---

## Parallel Operations

**Sequential writes (order matters):**

```javascript
await this.sessionRepository.create(data, transaction);
await this.bookRepository.updateStatus(id, status, cycle, transaction);
await this.historyRepository.create(history, transaction);
```

**Parallel reads (when safe):**

```javascript
const [book, sessions] = await Promise.all([
  this.bookRepository.getById(id),
  this.sessionRepository.getForBook(id),
]);
```

---

## Performance

### Keep Transactions Short

```javascript
// CORRECT: Fast transaction
await this.databaseClient.withTransaction(async (transaction) => {
  return this.repository.create(data, transaction);
});

// WRONG: External calls inside transaction
await this.databaseClient.withTransaction(async (transaction) => {
  await this.externalAPI.fetch(); // NO! Do this before or after
  return this.repository.create(data, transaction);
});
```

**Pattern:** Execute slow operations BEFORE or AFTER transaction.

### Minimize Locks

```javascript
// CORRECT
const book = await this.bookRepository.getById(id);
await this.databaseClient.withTransaction(async (transaction) => {
  await this.bookRepository.updateMetadata(book.id, data, transaction);
});

// WRONG: Long computation holding locks
await this.databaseClient.withTransaction(async (transaction) => {
  const book = await this.bookRepository.getById(id);
  await this.slowCalculation(); // Holds locks
  await this.bookRepository.updateMetadata(book.id, data, transaction);
});
```

---

## Nested Transactions

**Rule:** The adapter uses a single `BEGIN`/`COMMIT` per callback. Do not open a
`withTransaction` inside another `withTransaction` — PostgreSQL has no true nested
transactions, and a second connection would not see the first transaction's writes.

**Pattern:** One transaction per service execution.

```javascript
// WRONG: nested transaction
await this.databaseClient.withTransaction(async (transaction) => {
  await this.subService.execute(data); // Opens a second transaction
});

// CORRECT: single transaction composed from repositories
await this.databaseClient.withTransaction(async (transaction) => {
  await this.repository1.create(data, transaction);
  await this.repository2.update(id, data, transaction);
});
```

---

## Testing

```javascript
// Mock database client with transaction + rollback semantics
function createMockDatabaseClient() {
  const state = { commits: 0, rollbacks: 0 };
  const transaction = {
    query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
  };

  const databaseClient = {
    query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
    withTransaction: vi.fn(async (callback) => {
      try {
        const result = await callback(transaction);
        state.commits += 1;
        return result;
      } catch (error) {
        state.rollbacks += 1;
        throw error;
      }
    }),
  };

  return { databaseClient, transaction, state };
}

// Test rollback on error
test("rolls back on error", async () => {
  const { databaseClient, state } = createMockDatabaseClient();
  mockRepository.create.mockRejectedValue(new Error("DB Error"));

  await expect(service.execute(data)).rejects.toThrow("DB Error");

  expect(state.commits).toBe(0);
  expect(state.rollbacks).toBe(1);
});
```

---

## Prohibited

- Creating transactions in repositories
- Importing `mssql` or `pg` in a service
- Calling `BEGIN` / `COMMIT` / `ROLLBACK` manually in services
- Silent error catching (must re-throw)
- Returning error objects instead of throwing
- Nested transactions
- Multiple transactions per service
- Long-running operations in transaction
- Swallowing errors inside the transaction callback

---

## Expected Outcome

- ACID compliance for multi-table operations
- Consistent error handling
- Predictable rollback behavior
- Safe concurrent operations
- Testable transaction logic
- Explicit, readable boundaries

---

## References

- EXECUTION_CONTRACT.md - Transactions
- api-repositories skill - Transaction parameters
- logReadingSessionService.js - Reference implementation
