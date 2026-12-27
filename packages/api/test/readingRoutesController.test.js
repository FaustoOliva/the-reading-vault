import { describe, it, expect, beforeEach, vi } from "vitest";
import { ReadingRoutesController } from "../controllers/readingRoutesController.js";

function createResponse() {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  return res;
}

describe("ReadingRoutesController", () => {
  let controller;
  let getReadingRouteService;
  let createReadingRouteService;
  let updateReadingRouteService;
  let addReadingRouteItemService;
  let updateReadingRouteItemService;
  let removeReadingRouteItemService;

  beforeEach(() => {
    vi.clearAllMocks();
    getReadingRouteService = { execute: vi.fn() };
    createReadingRouteService = { execute: vi.fn() };
    updateReadingRouteService = { execute: vi.fn() };
    addReadingRouteItemService = { execute: vi.fn() };
    updateReadingRouteItemService = { execute: vi.fn() };
    removeReadingRouteItemService = { execute: vi.fn() };
    controller = new ReadingRoutesController(
      getReadingRouteService,
      createReadingRouteService,
      updateReadingRouteService,
      addReadingRouteItemService,
      updateReadingRouteItemService,
      removeReadingRouteItemService,
    );
  });

  it("returns null data when no active route exists", async () => {
    getReadingRouteService.execute.mockResolvedValue(null);
    const res = createResponse();
    const next = vi.fn();

    await controller.getActiveRoute({ query: {} }, res, next);

    expect(getReadingRouteService.execute).toHaveBeenCalledWith({
      year: undefined,
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: null });
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a planned month outside 1-12 before calling the service", async () => {
    const res = createResponse();
    const next = vi.fn();

    await controller.addItem(
      {
        params: { id: "1" },
        body: { bookId: 10, plannedMonth: 13 },
      },
      res,
      next,
    );

    expect(addReadingRouteItemService.execute).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ZodError" }),
    );
  });

  it("rejects an empty update body", async () => {
    const res = createResponse();
    const next = vi.fn();

    await controller.updateItem(
      { params: { itemId: "5" }, body: {} },
      res,
      next,
    );

    expect(updateReadingRouteItemService.execute).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ZodError" }),
    );
  });

  it("rejects non-numeric route ids", async () => {
    const res = createResponse();
    const next = vi.fn();

    await controller.getRouteById({ params: { id: "abc" } }, res, next);

    expect(getReadingRouteService.execute).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ZodError" }),
    );
  });

  it("returns removed confirmation for deleted items", async () => {
    removeReadingRouteItemService.execute.mockResolvedValue({ id: 5 });
    const res = createResponse();
    const next = vi.fn();

    await controller.removeItem({ params: { itemId: "5" } }, res, next);

    expect(removeReadingRouteItemService.execute).toHaveBeenCalledWith(5);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: { id: 5, removed: true },
    });
  });
});
