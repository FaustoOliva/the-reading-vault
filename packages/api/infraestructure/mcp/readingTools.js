/**
 * MCP Reading Tools
 * Local tool surface that lets an LLM manage books and reading sessions
 * without opening the app.
 *
 * Responsibilities:
 * - Validate tool input with Zod at the MCP boundary
 * - Delegate work to existing use cases (services)
 * - Return compact JSON results for the model
 *
 * Rules:
 * - No business logic and no direct database access
 * - No duplicated domain rules: the services and entities own them
 * - One use case per tool
 */

import { z } from "zod";
import {
  BookStatus,
  authorNameSchema,
  bookStatusSchema,
  bookTypeOptionalSchema,
  commentSchema,
  countryNameSchema,
  genresOptionalSchema,
  isbnOptionalSchema,
  pagesOptionalSchema,
  pagesSchema,
  publicationYearOptionalSchema,
  scoreOptionalSchema,
  synopsisOptionalSchema,
  titleSchema,
  readingRouteNameSchema,
  readingRouteYearSchema,
  readingRouteMonthSchema,
  readingRoutePositionSchema,
  readingRouteNoteSchema,
} from "@reading-vault/common";
import { AppError } from "../../errors/index.js";

const SEARCH_DEFAULT_LIMIT = 10;
const SEARCH_MAX_LIMIT = 20;

const searchBooksInputSchema = z
  .object({
    query: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .describe("Title or author text to search for"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(SEARCH_MAX_LIMIT)
      .optional()
      .describe("Maximum number of matches to return (default 10)"),
  })
  .strict();

const createBookInputSchema = z
  .object({
    title: titleSchema,
    author: z
      .object({
        name: authorNameSchema,
        nationality: countryNameSchema.optional(),
      })
      .strict(),
    isbn: isbnOptionalSchema,
    totalPages: pagesOptionalSchema,
    publicationYear: publicationYearOptionalSchema,
    bookType: bookTypeOptionalSchema,
    genres: genresOptionalSchema,
    synopsis: synopsisOptionalSchema,
    status: bookStatusSchema.optional(),
    score: scoreOptionalSchema,
    comment: commentSchema,
  })
  .strict();

/**
 * Cross-field rule mirrored from the HTTP controller: final statuses need a score
 * @param input - Validated create_book input
 * @returns Error message or null when valid
 */
function validateCreateBookInput(input) {
  if (
    (input.status === BookStatus.COMPLETED ||
      input.status === BookStatus.ABANDONED) &&
    input.score === undefined
  ) {
    return "score is required when creating a book with COMPLETED or ABANDONED status.";
  }

  return null;
}

const getBookReadingProgressInputSchema = z
  .object({
    bookId: z
      .number()
      .int()
      .positive()
      .describe("Book id returned by search_books"),
  })
  .strict();

const occurredAtInputSchema = z
  .string()
  .datetime()
  .refine((value) => new Date(value).getTime() <= Date.now(), {
    message: "Cannot log future sessions",
  });

const logReadingSessionInputSchema = z
  .object({
    bookId: z
      .number()
      .int()
      .positive()
      .describe("Book id returned by search_books"),
    pagesRead: z
      .number()
      .int()
      .positive()
      .describe("Pages read in this session"),
    occurredAt: occurredAtInputSchema
      .optional()
      .describe("ISO 8601 date when the reading happened. Defaults to now."),
  })
  .strict();

const updateBookTotalPagesInputSchema = z
  .object({
    bookId: z
      .number()
      .int()
      .positive()
      .describe("Book id returned by search_books"),
    totalPages: pagesSchema.describe(
      "Corrected total page count. Must be a positive integer.",
    ),
  })
  .strict();

const listBookReadingSessionsInputSchema = z
  .object({
    bookId: z
      .number()
      .int()
      .positive()
      .describe("Book id returned by search_books"),
  })
  .strict();

const updateReadingSessionInputSchema = z
  .object({
    sessionId: z
      .number()
      .int()
      .positive()
      .describe("Session id returned by list_book_reading_sessions"),
    pagesRead: pagesSchema
      .optional()
      .describe("Corrected pages read for this session"),
    occurredAt: occurredAtInputSchema
      .optional()
      .describe("Corrected ISO 8601 date when the reading happened"),
  })
  .strict()
  .refine(
    (input) => input.pagesRead !== undefined || input.occurredAt !== undefined,
    { message: "Provide at least one of pagesRead or occurredAt." },
  );

const getReadingRouteInputSchema = z
  .object({
    routeId: z
      .number()
      .int()
      .positive()
      .optional()
      .describe(
        "Route id returned by get_reading_route or create_reading_route",
      ),
    year: readingRouteYearSchema
      .optional()
      .describe("Year of the active route to fetch when routeId is omitted"),
  })
  .strict();

const createReadingRouteInputSchema = z
  .object({
    name: readingRouteNameSchema.describe("Name of the reading route"),
    year: readingRouteYearSchema.describe("Year the route is planned for"),
  })
  .strict();

const addReadingRouteItemInputSchema = z
  .object({
    routeId: z.number().int().positive(),
    bookId: z.number().int().positive().describe("Book id from search_books"),
    plannedMonth: readingRouteMonthSchema.describe("Month number 1-12"),
    position: readingRoutePositionSchema
      .optional()
      .describe("Order within the month; appended when omitted"),
    note: readingRouteNoteSchema.optional(),
    skipped: z.boolean().optional(),
  })
  .strict();

const updateReadingRouteItemInputSchema = z
  .object({
    itemId: z
      .number()
      .int()
      .positive()
      .describe(
        "Item id returned by get_reading_route or add_reading_route_item",
      ),
    plannedMonth: readingRouteMonthSchema.optional(),
    position: readingRoutePositionSchema.optional(),
    note: readingRouteNoteSchema.nullable().optional(),
    skipped: z.boolean().optional(),
  })
  .strict()
  .refine(
    (input) =>
      input.plannedMonth !== undefined ||
      input.position !== undefined ||
      input.note !== undefined ||
      input.skipped !== undefined,
    {
      message:
        "Provide at least one of plannedMonth, position, note or skipped.",
    },
  );

const removeReadingRouteItemInputSchema = z
  .object({
    itemId: z.number().int().positive(),
  })
  .strict();

/**
 * Build a successful tool result
 * @param payload - Serializable payload
 * @returns {Object} MCP tool result
 */
function toTextResult(payload) {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

/**
 * Convert known application errors into tool errors
 * @param toolName - Tool that failed
 * @param error - Thrown value
 * @returns {Object} MCP tool error result
 */
function toToolError(toolName, error) {
  if (error instanceof AppError) {
    return {
      isError: true,
      content: [{ type: "text", text: error.message }],
    };
  }

  console.error(`MCP tool "${toolName}" failed unexpectedly:`, error);

  return {
    isError: true,
    content: [
      {
        type: "text",
        text: `The ${toolName} tool failed unexpectedly. Check the server logs.`,
      },
    ],
  };
}

/**
 * Reduce a Book entity to the fields the model needs to act
 * @param book - Book domain entity
 * @returns {Object}
 */
function toBookSummary(book) {
  return {
    id: book.id,
    title: book.title,
    author: book.authorName,
    status: book.status,
    totalPages: book.totalPages,
    currentReadingCycle: book.currentReadingCycle,
    score: book.score,
  };
}

/**
 * Register the local reading tools on an MCP server
 * @param server - McpServer instance
 * @param services - Existing application use cases
 * @param services.getBooksService
 * @param services.getBookByIdService
 * @param services.createBookService
 * @param services.logReadingSessionService
 * @param services.updateReadingSessionService
 * @param services.getBookReadingSessionsService
 * @param services.updateBookService
 */
export function registerReadingTools(
  server,
  {
    getBooksService,
    getBookByIdService,
    createBookService,
    logReadingSessionService,
    updateReadingSessionService,
    getBookReadingSessionsService,
    updateBookService,
    getReadingRouteService,
    createReadingRouteService,
    addReadingRouteItemService,
    updateReadingRouteItemService,
    removeReadingRouteItemService,
  },
) {
  server.registerTool(
    "search_books",
    {
      description:
        "Search the reading library by book title or author name. Use it to find a book id before logging a reading session, and to check whether a book already exists before creating it.",
      inputSchema: searchBooksInputSchema,
    },
    async ({ query, limit }) => {
      try {
        const result = await getBooksService.execute(
          { titleSearch: query },
          { page: 1, limit: limit ?? SEARCH_DEFAULT_LIMIT },
        );

        return toTextResult({
          total: result.total,
          returned: result.books.length,
          books: result.books.map(toBookSummary),
        });
      } catch (error) {
        return toToolError("search_books", error);
      }
    },
  );

  server.registerTool(
    "get_book_reading_progress",
    {
      description:
        "Read-only progress for a book. Returns pagesReadInCurrentCycle, the cumulative pages already logged in the current reading cycle (not the pages read in a single session). Use it to compute the delta between the current progress and an absolute target page, then pass that delta as pagesRead to log_reading_session. Requires a bookId from search_books.",
      inputSchema: getBookReadingProgressInputSchema,
    },
    async ({ bookId }) => {
      try {
        const result = await getBookByIdService.execute(bookId);

        return toTextResult({
          book: {
            id: result.book.id,
            title: result.book.title,
            status: result.book.status,
            totalPages: result.book.total_pages,
            currentReadingCycle: result.book.current_reading_cycle,
            pagesReadInCurrentCycle: result.book.pages_read_in_current_cycle,
          },
          hint: "pagesReadInCurrentCycle is cumulative for the current cycle. To reach an absolute page, call log_reading_session with the difference as pagesRead.",
        });
      } catch (error) {
        return toToolError("get_book_reading_progress", error);
      }
    },
  );

  server.registerTool(
    "create_book",
    {
      description:
        "Create a book in the reading library. Requires a title and author.name. New books default to WISH_LIST; pass status COMPLETED or ABANDONED only for historical imports, together with a score. Use search_books first to avoid duplicates.",
      inputSchema: createBookInputSchema,
    },
    async (input) => {
      try {
        const validationMessage = validateCreateBookInput(input);

        if (validationMessage) {
          return {
            isError: true,
            content: [{ type: "text", text: validationMessage }],
          };
        }

        const book = await createBookService.execute(input);

        return toTextResult({ book: book.toJSON() });
      } catch (error) {
        return toToolError("create_book", error);
      }
    },
  );

  server.registerTool(
    "log_reading_session",
    {
      description:
        "Log pages read for an existing book. Requires a bookId from search_books. Abandoned books and books waiting for a review reject new sessions.",
      inputSchema: logReadingSessionInputSchema,
    },
    async ({ bookId, pagesRead, occurredAt }) => {
      try {
        const session = await logReadingSessionService.execute({
          bookId,
          pagesRead,
          occurredAt: occurredAt ? new Date(occurredAt) : undefined,
        });

        return toTextResult({
          session: session.toJSON(),
          hint: "If the book reached its last page it now waits for a review in the app before new sessions can be logged.",
        });
      } catch (error) {
        return toToolError("log_reading_session", error);
      }
    },
  );

  server.registerTool(
    "list_book_reading_sessions",
    {
      description:
        "List the reading sessions of a book, newest first, with their ids, reading cycle, pages read and date. Use it to find the sessionId to correct with update_reading_session.",
      inputSchema: listBookReadingSessionsInputSchema,
    },
    async ({ bookId }) => {
      try {
        const sessions = await getBookReadingSessionsService.execute(bookId);

        return toTextResult({
          bookId,
          count: sessions.length,
          sessions,
        });
      } catch (error) {
        return toToolError("list_book_reading_sessions", error);
      }
    },
  );

  server.registerTool(
    "update_reading_session",
    {
      description:
        "Correct pagesRead and/or occurredAt of an existing reading session. Requires a sessionId from list_book_reading_sessions. Sessions from finalized reading cycles cannot be edited and future dates are rejected. Editing pages revalidates the book total and may move a READING book to PENDING_SCORE when it reaches totalPages.",
      inputSchema: updateReadingSessionInputSchema,
    },
    async ({ sessionId, pagesRead, occurredAt }) => {
      try {
        const session = await updateReadingSessionService.execute(sessionId, {
          pagesRead,
          occurredAt: occurredAt ? new Date(occurredAt) : undefined,
        });

        return toTextResult({ session: session.toJSON() });
      } catch (error) {
        return toToolError("update_reading_session", error);
      }
    },
  );

  server.registerTool(
    "update_book_total_pages",
    {
      description:
        "Correct the total page count of an existing book. Use it when the stored page count is wrong. Only totalPages changes: status, reading sessions and the rest of the metadata stay untouched. Requires a bookId from search_books and a positive integer totalPages.",
      inputSchema: updateBookTotalPagesInputSchema,
    },
    async ({ bookId, totalPages }) => {
      try {
        const book = await updateBookService.execute(bookId, { totalPages });

        return toTextResult({
          book: {
            id: book.id,
            title: book.title,
            totalPages: book.totalPages,
            status: book.status,
          },
        });
      } catch (error) {
        return toToolError("update_book_total_pages", error);
      }
    },
  );

  server.registerTool(
    "get_reading_route",
    {
      description:
        "Read a reading route with its planned books and derived progress. Without arguments returns the latest active route; pass year for a specific year or routeId for an archived route. Item state and pages come from the linked book and its reading sessions.",
      inputSchema: getReadingRouteInputSchema,
    },
    async ({ routeId, year }) => {
      try {
        const route = await getReadingRouteService.execute({ routeId, year });

        return toTextResult({ route: route ? route.toJSON() : null });
      } catch (error) {
        return toToolError("get_reading_route", error);
      }
    },
  );

  server.registerTool(
    "create_reading_route",
    {
      description:
        "Create an ACTIVE reading route for a year. Only one active route is allowed per year. Then add books with add_reading_route_item using bookId values from search_books.",
      inputSchema: createReadingRouteInputSchema,
    },
    async ({ name, year }) => {
      try {
        const route = await createReadingRouteService.execute({ name, year });

        return toTextResult({ route: route.toJSON() });
      } catch (error) {
        return toToolError("create_reading_route", error);
      }
    },
  );

  server.registerTool(
    "add_reading_route_item",
    {
      description:
        "Add an existing book to a reading route for a planned month (1-12). Optionally set order within the month, a short note on why it is there, or mark it skipped. A book can appear only once per route.",
      inputSchema: addReadingRouteItemInputSchema,
    },
    async ({ routeId, bookId, plannedMonth, position, note, skipped }) => {
      try {
        const item = await addReadingRouteItemService.execute(routeId, {
          bookId,
          plannedMonth,
          position,
          note,
          skipped,
        });

        return toTextResult({ item: item.toJSON() });
      } catch (error) {
        return toToolError("add_reading_route_item", error);
      }
    },
  );

  server.registerTool(
    "update_reading_route_item",
    {
      description:
        "Reschedule, reorder, annotate or skip an item in a reading route. Provide at least one of plannedMonth, position, note (null clears it) or skipped.",
      inputSchema: updateReadingRouteItemInputSchema,
    },
    async ({ itemId, plannedMonth, position, note, skipped }) => {
      try {
        const item = await updateReadingRouteItemService.execute(itemId, {
          plannedMonth,
          position,
          note,
          skipped,
        });

        return toTextResult({ item: item.toJSON() });
      } catch (error) {
        return toToolError("update_reading_route_item", error);
      }
    },
  );

  server.registerTool(
    "remove_reading_route_item",
    {
      description:
        "Remove a book from its reading route. The book itself and its reading sessions are untouched.",
      inputSchema: removeReadingRouteItemInputSchema,
    },
    async ({ itemId }) => {
      try {
        const result = await removeReadingRouteItemService.execute(itemId);

        return toTextResult({ removed: true, itemId: result.id });
      } catch (error) {
        return toToolError("remove_reading_route_item", error);
      }
    },
  );
}
