/**
 * BookQueryBuilder
 * Builds SQL queries for book retrieval with dynamic filters
 *
 * Responsibilities:
 * - Construct SELECT and COUNT queries dynamically
 * - Apply filters (status, author, etc.)
 * - Handle pagination (LIMIT/OFFSET)
 * - Manage SQL parameters
 *
 * Benefits:
 * - Open/Closed Principle: extend with new filters without modifying existing code
 * - Single Responsibility: only query construction
 * - Testable: can verify generated SQL
 */

export class BookQueryBuilder {
  constructor() {
    this.filters = [];
    this.params = new Map();
    this.paginationConfig = null;
  }

  /**
   * Filter by book status
   * @param {string} status - BookStatus enum value
   * @returns {BookQueryBuilder} this for chaining
   */
  withStatus(status) {
    this.filters.push({
      condition: ` AND bs.internal_code = @status`,
      param: { name: "status", value: status },
    });
    return this;
  }

  /**
   * Filter by multiple book statuses
   * @param {string[]} statuses - BookStatus enum values
   * @returns {BookQueryBuilder} this for chaining
   */
  withStatuses(statuses) {
    if (!Array.isArray(statuses) || statuses.length === 0) {
      return this;
    }

    const params = statuses.map((status, index) => ({
      name: `status${index}`,
      value: status,
    }));

    const placeholders = params.map((param) => `@${param.name}`).join(", ");

    this.filters.push({
      condition: ` AND bs.internal_code IN (${placeholders})`,
      params,
    });

    return this;
  }

  /**
   * Filter by author ID
   * @param {number} authorId - Author ID
   * @returns {BookQueryBuilder} this for chaining
   */
  withAuthorId(authorId) {
    this.filters.push({
      condition: ` AND b.author_id = @authorId`,
      param: { name: "authorId", value: authorId },
    });
    return this;
  }

  /**
   * Filter by country (author's nationality)
   * @param {number} countryId - Country ID
   * @returns {BookQueryBuilder} this for chaining
   */
  withCountryId(countryId) {
    if (!countryId) return this;

    this.filters.push({
      condition: ` AND c.id = @countryId`,
      param: { name: "countryId", value: countryId },
    });
    return this;
  }

  /**
   * Search books by title or author name (partial match)
   * @param {string} keyword - Search keyword
   * @returns {BookQueryBuilder} this for chaining
   */
  withTitleSearch(keyword) {
    if (!keyword || keyword.trim() === "") return this;

    this.filters.push({
      condition: ` AND (b.title ILIKE @titleSearch OR a.name ILIKE @titleSearch)`,
      param: {
        name: "titleSearch",
        value: `%${keyword.trim()}%`,
      },
    });
    return this;
  }

  /**
   * Filter by score range (rating)
   * @param {number|null} minScore - Minimum score (inclusive)
   * @param {number|null} maxScore - Maximum score (inclusive)
   * @returns {BookQueryBuilder} this for chaining
   */
  withScoreRange(minScore, maxScore) {
    if (minScore !== null && minScore !== undefined) {
      this.filters.push({
        condition: ` AND b.score >= @minScore`,
        param: { name: "minScore", value: minScore },
      });
    }

    if (maxScore !== null && maxScore !== undefined) {
      this.filters.push({
        condition: ` AND b.score <= @maxScore`,
        param: { name: "maxScore", value: maxScore },
      });
    }

    return this;
  }

  /**
   * Filter by page count range
   * @param {number|null} minPages - Minimum pages (inclusive)
   * @param {number|null} maxPages - Maximum pages (inclusive)
   * @returns {BookQueryBuilder} this for chaining
   */
  withPageRange(minPages, maxPages) {
    if (minPages !== null && minPages !== undefined) {
      this.filters.push({
        condition: ` AND b.total_pages >= @minPages`,
        param: { name: "minPages", value: minPages },
      });
    }

    if (maxPages !== null && maxPages !== undefined) {
      this.filters.push({
        condition: ` AND b.total_pages <= @maxPages`,
        param: { name: "maxPages", value: maxPages },
      });
    }

    return this;
  }

  /**
   * Filter by publication year range
   * @param {number|null} startYear - Minimum publication year (inclusive)
   * @param {number|null} endYear - Maximum publication year (inclusive)
   * @returns {BookQueryBuilder} this for chaining
   */
  withPublicationYearRange(startYear, endYear) {
    if (startYear !== null && startYear !== undefined) {
      this.filters.push({
        condition: ` AND b.publication_year >= @publicationYearStart`,
        param: {
          name: "publicationYearStart",
          value: startYear,
        },
      });
    }

    if (endYear !== null && endYear !== undefined) {
      this.filters.push({
        condition: ` AND b.publication_year <= @publicationYearEnd`,
        param: {
          name: "publicationYearEnd",
          value: endYear,
        },
      });
    }

    return this;
  }

  /**
   * Filter by date range based on first status transition (creation proxy)
   * Note: Uses BookStatusHistory as proxy for book creation date since Books table lacks created_at
   * @param {Date|string|null} startDate - Start date (inclusive)
   * @param {Date|string|null} endDate - End date (inclusive)
   * @returns {BookQueryBuilder} this for chaining
   */
  withDateRange(startDate, endDate) {
    if (startDate) {
      this.filters.push({
        condition: ` AND EXISTS (
          SELECT 1 FROM BookStatusHistory bsh
          WHERE bsh.book_id = b.id
          AND bsh.created_at >= @startDate
        )`,
        param: {
          name: "startDate",
          value: new Date(startDate),
        },
      });
    }

    if (endDate) {
      this.filters.push({
        condition: ` AND EXISTS (
          SELECT 1 FROM BookStatusHistory bsh
          WHERE bsh.book_id = b.id
          AND bsh.created_at <= @endDate
        )`,
        param: {
          name: "endDate",
          value: new Date(endDate),
        },
      });
    }

    return this;
  }

  /**
   * Configure pagination
   * @param {number} page - Page number (1-based)
   * @param {number} limit - Items per page
   * @returns {BookQueryBuilder} this for chaining
   */
  paginate(page, limit) {
    this.paginationConfig = { page, limit };
    return this;
  }

  /**
   * Build the SELECT query for fetching books
   * @returns {string} SQL query
   */
  buildSelectQuery() {
    let query = `
      SELECT 
        b.id,
        b.title,
        b.isbn,
        bt.name as book_type,
        genre_data.genres,
        b.synopsis,
        b.author_id,
        a.name as author_name,
        c.name as author_nationality,
        c.iso_code as author_country_iso_code,
        b.total_pages,
        b.publication_year,
        bs.internal_code as status_code,
        b.current_reading_cycle,
        b.score,
        b.comment
      FROM Books b
      INNER JOIN Authors a ON b.author_id = a.id
      LEFT JOIN Countries c ON a.nationality_id = c.id
      INNER JOIN BookStatuses bs ON b.status_id = bs.id
      LEFT JOIN BookTypes bt ON b.book_type_id = bt.id
      LEFT JOIN LATERAL (
        SELECT string_agg(g.name, '||' ORDER BY g.id) as genres
        FROM BookGenres bg
        INNER JOIN Genres g ON g.id = bg.genre_id
        WHERE bg.book_id = b.id
      ) genre_data ON true
      WHERE 1=1
    `;

    // Apply all filters
    for (const filter of this.filters) {
      query += filter.condition;
    }

    // Add ordering
    query += ` ORDER BY b.id DESC`;

    // Add pagination if configured
    if (this.paginationConfig) {
      const { page, limit } = this.paginationConfig;
      const offset = (page - 1) * limit;
      query += ` LIMIT @limit OFFSET @offset`;

      this.params.set("offset", { value: offset });
      this.params.set("limit", { value: limit });
    }

    // Store filter parameters
    for (const filter of this.filters) {
      if (Array.isArray(filter.params)) {
        for (const param of filter.params) {
          this.params.set(param.name, { value: param.value });
        }
        continue;
      }

      if (filter.param) {
        this.params.set(filter.param.name, { value: filter.param.value });
      }
    }

    return query;
  }

  /**
   * Build the COUNT query for pagination metadata
   * @returns {string} SQL query
   */
  buildCountQuery() {
    let query = `
      SELECT COUNT(*) as total
      FROM Books b
      INNER JOIN Authors a ON b.author_id = a.id
      LEFT JOIN Countries c ON a.nationality_id = c.id
      INNER JOIN BookStatuses bs ON b.status_id = bs.id
      LEFT JOIN BookTypes bt ON b.book_type_id = bt.id
      WHERE 1=1
    `;

    // Apply all filters (same as SELECT)
    for (const filter of this.filters) {
      query += filter.condition;
    }

    return query;
  }

  /**
   * Get stored named parameters as a plain object
   * @returns {Object} { name: value }
   */
  getParams() {
    const result = {};
    for (const [name, param] of this.params.entries()) {
      result[name] = param.value;
    }
    return result;
  }

  /**
   * Get pagination configuration
   * @returns {{page: number, limit: number}|null}
   */
  getPaginationConfig() {
    return this.paginationConfig;
  }

  /**
   * Reset builder state for reuse
   * @returns {BookQueryBuilder} this for chaining
   */
  reset() {
    this.filters = [];
    this.params = new Map();
    this.paginationConfig = null;
    return this;
  }
}
