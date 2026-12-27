import { AppError } from "../base/AppError.js";

/**
 * Domain error raised when trying to modify an archived reading route
 */
export class ReadingRouteArchivedError extends AppError {
  constructor(routeId) {
    super(`Reading route ${routeId} is archived and cannot be modified`, 409);
    this.routeId = routeId;
  }
}
