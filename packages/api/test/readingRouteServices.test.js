import { describe, it, expect, beforeEach, vi } from "vitest";
import { BookStatus } from "@reading-vault/common";
import { ReadingRoute } from "../models/ReadingRoute.js";
import { ReadingRouteItem } from "../models/ReadingRouteItem.js";
import { Book } from "../models/Book.js";
import { CreateReadingRouteService } from "../services/createReadingRouteService.js";
import { GetReadingRouteService } from "../services/getReadingRouteService.js";
import { UpdateReadingRouteService } from "../services/updateReadingRouteService.js";
import { AddReadingRouteItemService } from "../services/addReadingRouteItemService.js";
import { UpdateReadingRouteItemService } from "../services/updateReadingRouteItemService.js";
import { RemoveReadingRouteItemService } from "../services/removeReadingRouteItemService.js";
import {
  ConflictError,
  DuplicateRouteBookError,
  NotFoundError,
  ReadingRouteArchivedError,
} from "../errors/index.js";

const mockTransaction = { query: vi.fn() };
const mockDatabaseClient = {
  query: vi.fn(),
  withTransaction: vi.fn(async (callback) => callback(mockTransaction)),
};

function makeItem(overrides = {}) {
  return new ReadingRouteItem({
    id: 1,
    routeId: 1,
    bookId: 10,
    plannedMonth: 1,
    position: 0,
    bookTitle: "Book",
    authorName: "Author",
    totalPages: 200,
    bookStatus: BookStatus.WISH_LIST,
    currentReadingCycle: 1,
    pagesReadInCurrentCycle: 0,
    ...overrides,
  });
}

function makeRoute(overrides = {}) {
  return new ReadingRoute({
    id: 1,
    name: "Route 2027",
    year: 2027,
    status: "ACTIVE",
    items: [],
    ...overrides,
  });
}

describe("Reading route services", () => {
  let routeRepository;
  let bookRepository;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDatabaseClient.withTransaction.mockImplementation(async (callback) =>
      callback(mockTransaction),
    );
    routeRepository = {
      getById: vi.fn(),
      getActive: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      getNextPosition: vi.fn(),
      addItem: vi.fn(),
      getItemById: vi.fn(),
      updateItem: vi.fn(),
      deleteItem: vi.fn(),
    };
    bookRepository = {
      getById: vi.fn(),
    };
  });

  describe("CreateReadingRouteService", () => {
    it("rejects a second active route for the same year", async () => {
      routeRepository.getActive.mockResolvedValue(makeRoute());
      const service = new CreateReadingRouteService(
        mockDatabaseClient,
        routeRepository,
      );

      await expect(
        service.execute({ name: "Another", year: 2027 }),
      ).rejects.toThrow(ConflictError);
      expect(mockDatabaseClient.withTransaction).not.toHaveBeenCalled();
    });

    it("creates the route in a transaction and returns it with items", async () => {
      const created = makeRoute({ id: 5 });
      routeRepository.getActive.mockResolvedValue(null);
      routeRepository.create.mockResolvedValue(created);
      routeRepository.getById.mockResolvedValue(created);
      const service = new CreateReadingRouteService(
        mockDatabaseClient,
        routeRepository,
      );

      const result = await service.execute({ name: "Route 2027", year: 2027 });

      expect(routeRepository.create).toHaveBeenCalledWith(
        { name: "Route 2027", year: 2027, status: "ACTIVE" },
        mockTransaction,
      );
      expect(result).toBe(created);
    });
  });

  describe("GetReadingRouteService", () => {
    it("throws NotFoundError when routeId does not exist", async () => {
      routeRepository.getById.mockResolvedValue(null);
      const service = new GetReadingRouteService(routeRepository);

      await expect(service.execute({ routeId: 9 })).rejects.toThrow(
        NotFoundError,
      );
    });

    it("returns the active route for a year and null when none exists", async () => {
      routeRepository.getActive.mockResolvedValue(null);
      const service = new GetReadingRouteService(routeRepository);

      await expect(service.execute({ year: 2027 })).resolves.toBeNull();
      expect(routeRepository.getActive).toHaveBeenCalledWith(2027);

      await service.execute();
      expect(routeRepository.getActive).toHaveBeenLastCalledWith(null);
    });
  });

  describe("UpdateReadingRouteService", () => {
    it("archives the route through the entity", async () => {
      const route = makeRoute();
      routeRepository.getById.mockResolvedValue(route);
      routeRepository.update.mockResolvedValue(route);
      const service = new UpdateReadingRouteService(
        mockDatabaseClient,
        routeRepository,
      );

      await service.execute(1, { status: "ARCHIVED" });

      expect(route.status).toBe("ARCHIVED");
      expect(routeRepository.update).toHaveBeenCalledWith(
        route,
        mockTransaction,
      );
    });

    it("blocks reactivation when another active route exists", async () => {
      routeRepository.getById.mockResolvedValue(
        makeRoute({ status: "ARCHIVED" }),
      );
      routeRepository.getActive.mockResolvedValue(makeRoute({ id: 2 }));
      const service = new UpdateReadingRouteService(
        mockDatabaseClient,
        routeRepository,
      );

      await expect(service.execute(1, { status: "ACTIVE" })).rejects.toThrow(
        ConflictError,
      );
    });
  });

  describe("AddReadingRouteItemService", () => {
    let service;

    beforeEach(() => {
      service = new AddReadingRouteItemService(
        mockDatabaseClient,
        routeRepository,
        bookRepository,
      );
    });

    it("returns NotFoundError when the route does not exist", async () => {
      routeRepository.getById.mockResolvedValue(null);

      await expect(
        service.execute(1, { bookId: 10, plannedMonth: 1 }),
      ).rejects.toThrow(NotFoundError);
    });

    it("blocks mutations on archived routes", async () => {
      routeRepository.getById.mockResolvedValue(
        makeRoute({ status: "ARCHIVED" }),
      );

      await expect(
        service.execute(1, { bookId: 10, plannedMonth: 1 }),
      ).rejects.toThrow(ReadingRouteArchivedError);
    });

    it("returns NotFoundError when the book does not exist", async () => {
      routeRepository.getById.mockResolvedValue(makeRoute());
      bookRepository.getById.mockResolvedValue(null);

      await expect(
        service.execute(1, { bookId: 10, plannedMonth: 1 }),
      ).rejects.toThrow(NotFoundError);
    });

    it("rejects duplicate books through the route entity", async () => {
      routeRepository.getById.mockResolvedValue(
        makeRoute({ items: [makeItem({ bookId: 10 })] }),
      );
      bookRepository.getById.mockResolvedValue(
        new Book({
          id: 10,
          title: "Book",
          authorName: "Author",
          status: BookStatus.WISH_LIST,
          currentReadingCycle: 1,
        }),
      );

      await expect(
        service.execute(1, { bookId: 10, plannedMonth: 2 }),
      ).rejects.toThrow(DuplicateRouteBookError);
    });

    it("appends the item at the next position when none is provided", async () => {
      const createdItem = makeItem({ id: 3, plannedMonth: 2, position: 2 });
      routeRepository.getById.mockResolvedValue(makeRoute());
      bookRepository.getById.mockResolvedValue(
        new Book({
          id: 10,
          title: "Book",
          authorName: "Author",
          status: BookStatus.WISH_LIST,
          currentReadingCycle: 1,
        }),
      );
      routeRepository.getNextPosition.mockResolvedValue(2);
      routeRepository.addItem.mockResolvedValue(3);
      routeRepository.getItemById.mockResolvedValue(createdItem);

      const result = await service.execute(1, { bookId: 10, plannedMonth: 2 });

      expect(routeRepository.addItem).toHaveBeenCalledWith(
        {
          routeId: 1,
          bookId: 10,
          plannedMonth: 2,
          position: 2,
          note: null,
          skipped: false,
        },
        mockTransaction,
      );
      expect(result).toBe(createdItem);
    });
  });

  describe("UpdateReadingRouteItemService", () => {
    let service;

    beforeEach(() => {
      service = new UpdateReadingRouteItemService(
        mockDatabaseClient,
        routeRepository,
      );
    });

    it("throws NotFoundError when the item does not exist", async () => {
      routeRepository.getItemById.mockResolvedValue(null);

      await expect(service.execute(99, { skipped: true })).rejects.toThrow(
        NotFoundError,
      );
    });

    it("updates the item fields and returns the refreshed item", async () => {
      const item = makeItem();
      const refreshed = makeItem({ skipped: true });
      routeRepository.getItemById
        .mockResolvedValueOnce(item)
        .mockResolvedValueOnce(refreshed);
      routeRepository.getById.mockResolvedValue(makeRoute({ items: [item] }));

      const result = await service.execute(1, { skipped: true });

      expect(item.skipped).toBe(true);
      expect(routeRepository.updateItem).toHaveBeenCalledWith(
        item,
        mockTransaction,
      );
      expect(result).toBe(refreshed);
    });
  });

  describe("RemoveReadingRouteItemService", () => {
    it("deletes the item when the route is active", async () => {
      const item = makeItem();
      routeRepository.getItemById.mockResolvedValue(item);
      routeRepository.getById.mockResolvedValue(makeRoute({ items: [item] }));
      const service = new RemoveReadingRouteItemService(
        mockDatabaseClient,
        routeRepository,
      );

      await expect(service.execute(1)).resolves.toEqual({ id: 1 });
      expect(routeRepository.deleteItem).toHaveBeenCalledWith(
        1,
        mockTransaction,
      );
    });

    it("blocks removal when the route is archived", async () => {
      const item = makeItem();
      routeRepository.getItemById.mockResolvedValue(item);
      routeRepository.getById.mockResolvedValue(
        makeRoute({ status: "ARCHIVED", items: [item] }),
      );
      const service = new RemoveReadingRouteItemService(
        mockDatabaseClient,
        routeRepository,
      );

      await expect(service.execute(1)).rejects.toThrow(
        ReadingRouteArchivedError,
      );
    });
  });
});
