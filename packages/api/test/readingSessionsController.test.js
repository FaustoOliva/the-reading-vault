/**
 * ReadingSessionsController Test Suite
 * Covers request validation at the HTTP boundary
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { ReadingSessionsController } from "../controllers/readingSessionsController.js";

function createResponse() {
  const res = {
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
}

describe("ReadingSessionsController", () => {
  let controller;
  let logReadingSessionService;
  let getRecentReadingSessionService;
  let updateReadingSessionService;

  beforeEach(() => {
    vi.clearAllMocks();
    logReadingSessionService = { execute: vi.fn() };
    getRecentReadingSessionService = { execute: vi.fn() };
    updateReadingSessionService = { execute: vi.fn() };
    controller = new ReadingSessionsController(
      logReadingSessionService,
      getRecentReadingSessionService,
      updateReadingSessionService,
    );
  });

  it("rejects future occurredAt when logging a session", async () => {
    const req = {
      body: {
        bookId: 4,
        pagesRead: 10,
        occurredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
    };
    const res = createResponse();
    const next = vi.fn();

    await controller.logSession(req, res, next);

    expect(logReadingSessionService.execute).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ZodError" }),
    );
  });

  it("rejects future occurredAt when updating a session", async () => {
    const req = {
      params: { id: "7" },
      body: {
        pagesRead: 10,
        occurredAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      },
    };
    const res = createResponse();
    const next = vi.fn();

    await controller.updateSession(req, res, next);

    expect(updateReadingSessionService.execute).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ name: "ZodError" }),
    );
  });

  it("accepts a past occurredAt and returns the updated session", async () => {
    const occurredAt = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const req = {
      params: { id: "7" },
      body: { pagesRead: 10, occurredAt },
    };
    const res = createResponse();
    const next = vi.fn();
    updateReadingSessionService.execute.mockResolvedValue({
      toJSON: () => ({ id: 7, pagesRead: 10 }),
    });

    await controller.updateSession(req, res, next);

    expect(updateReadingSessionService.execute).toHaveBeenCalledWith(7, {
      pagesRead: 10,
      occurredAt: new Date(occurredAt),
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });
});
