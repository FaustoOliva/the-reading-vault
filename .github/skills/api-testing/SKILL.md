---
name: api-testing
description: Rules for writing correct, executable and meaningful tests using Vitest.
---

## Scope

This skill applies when:

- Writing tests
- Updating existing tests
- Choosing what to test
- Mocking dependencies

---

## Testing Framework

- Vitest is the only allowed testing framework.
- Test files must use `.test.ts` or `.spec.ts`.
- Tests must run with no additional configuration.

---

## What to Test

### Services (Primary Focus)

- Each use case service MUST have unit tests.
- Test observable behavior, not implementation details.
- Mock repositories and infrastructure only.

### Domain Models

- Test invariants and state transitions.
- FSM behavior must be explicitly tested.
- Do NOT test getters or trivial value objects.

### Transaction Integration Tests (Mandatory for Transactional Services)

When a service uses transactions (mutates 2+ tables), create a dedicated integration test file.

**File naming:** `transactionIntegration.test.js` or `<service>TransactionIntegration.test.js`

**Required scenarios:**

1. **Timeout Handling**
   - Operation exceeds timeout limit
   - Multiple concurrent timeouts
   - Error code: `ETIMEOUT`

2. **Deadlock Detection**
   - PostgreSQL deadlock error (`40P01`)
   - Verify rollback on deadlock
   - Test all transaction steps (not just first)

3. **Lock Timeout**
   - Resource locked by another transaction
   - Error code: `55P03` (lock_not_available)

4. **Rollback Guarantees**
   - Any error triggers rollback
   - Commit never executes after error
   - Rollback failure doesn't commit

5. **Concurrent Conflicts**
   - Concurrent modifications to same resource
   - One succeeds, one fails pattern

**Pattern:** mock the `DatabaseClient` port (never `mssql`/`pg`) with a fake
`withTransaction` that implements rollback on throw.

```javascript
const createTransactionalClient = () => {
  const state = { commits: 0, rollbacks: 0 };
  const transaction = {
    query: vi.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
  };

  const client = {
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

  return { client, transaction, state };
};

describe("Transaction Integration Tests", () => {
  it("should rollback transaction when operation times out", async () => {
    // Arrange
    const { client, state } = createTransactionalClient();

    // Simulate timeout error
    const timeoutError = new Error("Timeout");
    timeoutError.code = "57014";
    mockRepository.create.mockRejectedValue(timeoutError);

    // Act & Assert
    await expect(service.execute(input)).rejects.toThrow(timeoutError);

    // Verify transaction lifecycle
    expect(state.rollbacks).toBe(1);
    expect(state.commits).toBe(0);
  });
});
```

**Key assertions:**

- `withTransaction` called once
- rollback path taken on error (no commit)
- commit path taken on success
- Original error re-thrown

**Reference:** See `test/transactionIntegration.test.js` for complete examples.

---

## What NOT to Test

Tests must NOT:

- Import database clients
- Import HTTP servers
- Import controllers or routes
- Rely on real filesystem or network
- Test framework behavior

---

## Test Structure (AAA Mandatory)

Each test MUST follow:

1. Arrange
   - Build domain entities
   - Mock dependencies
2. Act
   - Execute the service or domain method
3. Assert
   - Verify result or thrown error

Mixing steps is forbidden.

---

## Mocking Rules

- Use `vi.fn()` and `vi.mock()` only.
- Mocks must be local to the test file.
- Do NOT mock domain models.
- Repositories must be mocked via interfaces or contracts.

---

## Error Testing

- Domain errors must be asserted explicitly.
- Use `toThrow()` with the exact error type.
- Do NOT assert on error messages.

---

## File Organization

- Tests live under `/test`
- Folder structure must mirror `/services` or `/models`
- One test file per service or domain entity
- Transaction integration tests: dedicated files (e.g., `transactionIntegration.test.js`)

**For transactional services:**

- Create both unit test (`<service>.test.js`) AND integration test
- Unit tests: mock transaction, test business logic
- Integration tests: verify transaction lifecycle, timeouts, deadlocks

---

## Coverage Rules

- Minimum coverage target: 70%
- Target coverage: 80%+
- Coverage is a quality signal, not a goal.
- Missing edge cases are more important than numbers.

**Mandatory for transactional services:**

- Unit tests covering business logic
- Integration tests covering transaction errors (timeout, deadlock, rollback)

---

## Prohibited Practices

❌ Snapshot testing  
❌ Testing private methods  
❌ Conditional logic inside tests  
❌ Sharing mutable state between tests

---

## Expected Outcome

- Tests compile and run on first execution
- Clear intent per test
- Fast feedback loop
- No flaky behavior
