import { describe, it, expect, beforeEach, vi } from "vitest";
import { registerReadingTools } from "../infraestructure/mcp/readingTools.js";
import { NotFoundError } from "../errors/index.js";

function createFakeServer() {
  const tools = new Map();

  return {
    tools,
    registerTool(name, config, handler) {
      tools.set(name, { config, handler });
    },
  };
}

describe("registerReadingTools", () => {
  let server;
  let getBooksService;
  let getBookByIdService;
  let createBookService;
  let logReadingSessionService;
  let updateReadingSessionService;
  let getBookReadingSessionsService;
  let updateBookService;
  let getReadingRouteService;
  let createReadingRouteService;
  let addReadingRouteItemService;
  let updateReadingRouteItemService;
  let removeReadingRouteItemService;

  beforeEach(() => {
    server = createFakeServer();

    getBooksService = { execute: vi.fn() };
    getBookByIdService = { execute: vi.fn() };
    createBookService = { execute: vi.fn() };
    logReadingSessionService = { execute: vi.fn() };
    updateReadingSessionService = { execute: vi.fn() };
    getBookReadingSessionsService = { execute: vi.fn() };
    updateBookService = { execute: vi.fn() };
    getReadingRouteService = { execute: vi.fn() };
    createReadingRouteService = { execute: vi.fn() };
    addReadingRouteItemService = { execute: vi.fn() };
    updateReadingRouteItemService = { execute: vi.fn() };
    removeReadingRouteItemService = { execute: vi.fn() };

    registerReadingTools(server, {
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
    });
  });

  it("registers the narrow reading tool surface", () => {
    expect(Array.from(server.tools.keys()).sort()).toEqual([
      "add_reading_route_item",
      "create_book",
      "create_reading_route",
      "get_book_reading_progress",
      "get_reading_route",
      "list_book_reading_sessions",
      "log_reading_session",
      "remove_reading_route_item",
      "search_books",
      "update_book_total_pages",
      "update_reading_route_item",
      "update_reading_session",
    ]);
  });

  it("searches books through GetBooksService with a bounded limit", async () => {
    getBooksService.execute.mockResolvedValue({
      total: 1,
      books: [
        {
          id: 4,
          title: "El túnel",
          authorName: "Ernesto Sabato",
          status: "READING",
          totalPages: 160,
          currentReadingCycle: 1,
          score: null,
        },
      ],
    });

    const result = await server.tools.get("search_books").handler({
      query: "sabato",
    });

    expect(getBooksService.execute).toHaveBeenCalledWith(
      { titleSearch: "sabato" },
      { page: 1, limit: 10 },
    );
    expect(JSON.parse(result.content[0].text)).toMatchObject({
      total: 1,
      returned: 1,
      books: [{ id: 4, title: "El túnel", author: "Ernesto Sabato" }],
    });
  });

  it("reports cumulative current-cycle progress through GetBookByIdService", async () => {
    getBookByIdService.execute.mockResolvedValue({
      book: {
        id: 1082,
        title: "El ojo de Goliat",
        status: "READING",
        total_pages: 145,
        current_reading_cycle: 1,
        pages_read_in_current_cycle: 43,
      },
    });

    const result = await server.tools.get("get_book_reading_progress").handler({
      bookId: 1082,
    });
    const payload = JSON.parse(result.content[0].text);

    expect(getBookByIdService.execute).toHaveBeenCalledWith(1082);
    expect(payload.book).toEqual({
      id: 1082,
      title: "El ojo de Goliat",
      status: "READING",
      totalPages: 145,
      currentReadingCycle: 1,
      pagesReadInCurrentCycle: 43,
    });
    expect(payload.hint).toContain("cumulative");
  });

  it("reports reading-progress application errors as tool errors", async () => {
    getBookByIdService.execute.mockRejectedValue(
      new NotFoundError("Book", 999),
    );

    const result = await server.tools.get("get_book_reading_progress").handler({
      bookId: 999,
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Book");
  });

  it("creates a book through CreateBookService", async () => {
    createBookService.execute.mockResolvedValue({
      toJSON: () => ({ id: 9, title: "Ficciones", status: "WISH_LIST" }),
    });

    const result = await server.tools.get("create_book").handler({
      title: "Ficciones",
      author: { name: "Jorge Luis Borges" },
    });

    expect(createBookService.execute).toHaveBeenCalledWith({
      title: "Ficciones",
      author: { name: "Jorge Luis Borges" },
    });
    expect(JSON.parse(result.content[0].text)).toEqual({
      book: { id: 9, title: "Ficciones", status: "WISH_LIST" },
    });
  });

  it("rejects a final status without a score before calling the service", async () => {
    const result = await server.tools.get("create_book").handler({
      title: "Historical import",
      author: { name: "Someone" },
      status: "COMPLETED",
    });

    expect(result.isError).toBe(true);
    expect(createBookService.execute).not.toHaveBeenCalled();
  });

  it("logs a session and converts the occurredAt string to a Date", async () => {
    logReadingSessionService.execute.mockResolvedValue({
      toJSON: () => ({ id: 31, bookId: 4, pagesRead: 20, readingCycle: 1 }),
    });

    const result = await server.tools.get("log_reading_session").handler({
      bookId: 4,
      pagesRead: 20,
      occurredAt: "2026-04-01T18:30:00.000Z",
    });

    const input = logReadingSessionService.execute.mock.calls[0][0];

    expect(input.bookId).toBe(4);
    expect(input.pagesRead).toBe(20);
    expect(input.occurredAt).toBeInstanceOf(Date);
    expect(JSON.parse(result.content[0].text).session).toMatchObject({
      id: 31,
      bookId: 4,
    });
  });

  it("reports application errors as tool errors", async () => {
    logReadingSessionService.execute.mockRejectedValue(
      new NotFoundError("Book", 404),
    );

    const result = await server.tools.get("log_reading_session").handler({
      bookId: 404,
      pagesRead: 5,
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Book");
  });

  it("updates only the total page count through UpdateBookService", async () => {
    updateBookService.execute.mockResolvedValue({
      id: 1082,
      title: "El ojo de Goliat",
      totalPages: 162,
      status: "READING",
    });

    const result = await server.tools
      .get("update_book_total_pages")
      .handler({ bookId: 1082, totalPages: 162 });

    expect(updateBookService.execute).toHaveBeenCalledWith(1082, {
      totalPages: 162,
    });
    expect(JSON.parse(result.content[0].text)).toEqual({
      book: {
        id: 1082,
        title: "El ojo de Goliat",
        totalPages: 162,
        status: "READING",
      },
    });
  });

  it("reports total-page update application errors as tool errors", async () => {
    updateBookService.execute.mockRejectedValue(new NotFoundError("Book", 999));

    const result = await server.tools
      .get("update_book_total_pages")
      .handler({ bookId: 999, totalPages: 162 });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Book");
  });

  it("lists book reading sessions through GetBookReadingSessionsService", async () => {
    getBookReadingSessionsService.execute.mockResolvedValue([
      {
        id: 31,
        bookId: 4,
        readingCycle: 1,
        pagesRead: 20,
        occurredAt: "2026-04-01T18:30:00.000Z",
      },
    ]);

    const result = await server.tools
      .get("list_book_reading_sessions")
      .handler({ bookId: 4 });

    expect(getBookReadingSessionsService.execute).toHaveBeenCalledWith(4);
    expect(JSON.parse(result.content[0].text)).toEqual({
      bookId: 4,
      count: 1,
      sessions: [
        {
          id: 31,
          bookId: 4,
          readingCycle: 1,
          pagesRead: 20,
          occurredAt: "2026-04-01T18:30:00.000Z",
        },
      ],
    });
  });

  it("reports session-listing application errors as tool errors", async () => {
    getBookReadingSessionsService.execute.mockRejectedValue(
      new NotFoundError("Book", 999),
    );

    const result = await server.tools
      .get("list_book_reading_sessions")
      .handler({ bookId: 999 });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("Book");
  });

  it("updates a session and converts the occurredAt string to a Date", async () => {
    updateReadingSessionService.execute.mockResolvedValue({
      toJSON: () => ({ id: 31, bookId: 4, pagesRead: 15, readingCycle: 1 }),
    });

    const result = await server.tools.get("update_reading_session").handler({
      sessionId: 31,
      pagesRead: 15,
      occurredAt: "2026-04-01T18:30:00.000Z",
    });

    const [sessionId, input] =
      updateReadingSessionService.execute.mock.calls[0];

    expect(sessionId).toBe(31);
    expect(input.pagesRead).toBe(15);
    expect(input.occurredAt).toBeInstanceOf(Date);
    expect(JSON.parse(result.content[0].text).session).toMatchObject({
      id: 31,
      pagesRead: 15,
    });
  });

  it("reports session-update application errors as tool errors", async () => {
    updateReadingSessionService.execute.mockRejectedValue(
      new NotFoundError("ReadingSession", 999),
    );

    const result = await server.tools
      .get("update_reading_session")
      .handler({ sessionId: 999, pagesRead: 10 });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain("ReadingSession");
  });

  it("requires a positive sessionId and at least one editable field", () => {
    const { inputSchema } = server.tools.get("update_reading_session").config;

    expect(
      inputSchema.safeParse({ sessionId: 31, pagesRead: 10 }).success,
    ).toBe(true);
    expect(
      inputSchema.safeParse({
        sessionId: 31,
        occurredAt: "2026-04-01T18:30:00.000Z",
      }).success,
    ).toBe(true);
    expect(inputSchema.safeParse({ sessionId: 31 }).success).toBe(false);
    expect(inputSchema.safeParse({ sessionId: 0, pagesRead: 10 }).success).toBe(
      false,
    );
    expect(inputSchema.safeParse({ sessionId: 31, pagesRead: 0 }).success).toBe(
      false,
    );
    expect(
      inputSchema.safeParse({ sessionId: 31, pagesRead: 10, bookId: 4 })
        .success,
    ).toBe(false);
  });

  it("rejects future occurredAt values in session tools", () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const logSchema = server.tools.get("log_reading_session").config
      .inputSchema;
    const updateSchema = server.tools.get("update_reading_session").config
      .inputSchema;

    expect(
      logSchema.safeParse({
        bookId: 4,
        pagesRead: 10,
        occurredAt: future,
      }).success,
    ).toBe(false);
    expect(
      updateSchema.safeParse({
        sessionId: 31,
        occurredAt: future,
      }).success,
    ).toBe(false);
  });

  it("requires a positive integer totalPages and rejects unknown fields", () => {
    const { inputSchema } = server.tools.get("update_book_total_pages").config;

    expect(
      inputSchema.safeParse({ bookId: 1082, totalPages: 162 }).success,
    ).toBe(true);
    expect(inputSchema.safeParse({ bookId: 1082, totalPages: 0 }).success).toBe(
      false,
    );
    expect(
      inputSchema.safeParse({ bookId: 1082, totalPages: -1 }).success,
    ).toBe(false);
    expect(
      inputSchema.safeParse({ bookId: 1082, totalPages: 162.5 }).success,
    ).toBe(false);
    expect(inputSchema.safeParse({ bookId: 0, totalPages: 162 }).success).toBe(
      false,
    );
    expect(
      inputSchema.safeParse({
        bookId: 1082,
        totalPages: 162,
        status: "READING",
      }).success,
    ).toBe(false);
  });

  it("returns the active reading route and forwards lookup arguments", async () => {
    getReadingRouteService.execute.mockResolvedValue({
      toJSON: () => ({ id: 1, name: "Route 2027", year: 2027, items: [] }),
    });

    const result = await server.tools
      .get("get_reading_route")
      .handler({ year: 2027 });

    expect(getReadingRouteService.execute).toHaveBeenCalledWith({
      routeId: undefined,
      year: 2027,
    });
    expect(JSON.parse(result.content[0].text).route).toMatchObject({
      id: 1,
      name: "Route 2027",
    });
  });

  it("returns null route data when there is no active route", async () => {
    getReadingRouteService.execute.mockResolvedValue(null);

    const result = await server.tools.get("get_reading_route").handler({});

    expect(JSON.parse(result.content[0].text)).toEqual({ route: null });
  });

  it("creates a reading route through CreateReadingRouteService", async () => {
    createReadingRouteService.execute.mockResolvedValue({
      toJSON: () => ({ id: 2, name: "Route", year: 2027, items: [] }),
    });

    const result = await server.tools
      .get("create_reading_route")
      .handler({ name: "Route", year: 2027 });

    expect(createReadingRouteService.execute).toHaveBeenCalledWith({
      name: "Route",
      year: 2027,
    });
    expect(JSON.parse(result.content[0].text).route.id).toBe(2);
  });

  it("adds a book to a route and returns the created item", async () => {
    addReadingRouteItemService.execute.mockResolvedValue({
      toJSON: () => ({ id: 9, bookId: 10, plannedMonth: 2 }),
    });

    const result = await server.tools
      .get("add_reading_route_item")
      .handler({ routeId: 1, bookId: 10, plannedMonth: 2 });

    expect(addReadingRouteItemService.execute).toHaveBeenCalledWith(1, {
      bookId: 10,
      plannedMonth: 2,
      position: undefined,
      note: undefined,
      skipped: undefined,
    });
    expect(JSON.parse(result.content[0].text).item.id).toBe(9);
  });

  it("validates reading route item updates before calling the service", () => {
    const { inputSchema } = server.tools.get(
      "update_reading_route_item",
    ).config;

    expect(inputSchema.safeParse({ itemId: 9, skipped: true }).success).toBe(
      true,
    );
    expect(inputSchema.safeParse({ itemId: 9, plannedMonth: 13 }).success).toBe(
      false,
    );
    expect(inputSchema.safeParse({ itemId: 9 }).success).toBe(false);
    expect(
      inputSchema.safeParse({ itemId: 9, skipped: true, routeId: 1 }).success,
    ).toBe(false);
  });

  it("removes a route item and reports it", async () => {
    removeReadingRouteItemService.execute.mockResolvedValue({ id: 9 });

    const result = await server.tools
      .get("remove_reading_route_item")
      .handler({ itemId: 9 });

    expect(removeReadingRouteItemService.execute).toHaveBeenCalledWith(9);
    expect(JSON.parse(result.content[0].text)).toEqual({
      removed: true,
      itemId: 9,
    });
  });
});
