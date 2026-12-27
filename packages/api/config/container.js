/**
 * Dependency Injection Container
 * Centralizes instantiation and wiring of all application dependencies
 */

import { HealthController } from "../controllers/healthController.js";
import { BooksController } from "../controllers/booksController.js";
import { ReadingSessionsController } from "../controllers/readingSessionsController.js";
import { AuthorsController } from "../controllers/authorsController.js";
import { CountriesController } from "../controllers/countriesController.js";
import { BookTypesController } from "../controllers/bookTypesController.js";
import { GenresController } from "../controllers/genresController.js";
import { KpiController } from "../controllers/kpiController.js";
import { AIController } from "../controllers/aiController.js";
import { ReadingRoutesController } from "../controllers/readingRoutesController.js";
import { PostgresClient } from "../infraestructure/database/postgresClient.js";
import { DatabaseRepository } from "../infraestructure/database/DatabaseRepository.js";
import { BookRepository } from "../infraestructure/repositories/bookRepository.js";
import { AuthorRepository } from "../infraestructure/repositories/authorRepository.js";
import { CountryRepository } from "../infraestructure/repositories/countryRepository.js";
import { BookTypesRepository } from "../infraestructure/repositories/bookTypesRepository.js";
import { GenresRepository } from "../infraestructure/repositories/genresRepository.js";
import { ReadingSessionRepository } from "../infraestructure/repositories/readingSessionRepository.js";
import { BookStatusHistoryRepository } from "../infraestructure/repositories/bookStatusHistoryRepository.js";
import { ReadingStatsRepository } from "../infraestructure/repositories/readingStatsRepository.js";
import { ReadingRouteRepository } from "../infraestructure/repositories/readingRouteRepository.js";
import { AIContextRepository } from "../infraestructure/repositories/aiContextRepository.js";
import { OpenAIClient } from "../infraestructure/ai/openAIClient.js";
import { BookCoverStorage } from "../infraestructure/bookCoverStorage.js";
import { GetBooksService } from "../services/getBooksService.js";
import { GetBookByIdService } from "../services/getBookByIdService.js";
import { GetBookCoverService } from "../services/getBookCoverService.js";
import { CreateBookService } from "../services/createBookService.js";
import { LogReadingSessionService } from "../services/logReadingSessionService.js";
import { GetRecentReadingSessionService } from "../services/getRecentReadingSessionService.js";
import { UpdateReadingSessionService } from "../services/updateReadingSessionService.js";
import { GetBookReadingSessionsService } from "../services/getBookReadingSessionsService.js";
import { UpdateBookService } from "../services/updateBookService.js";
import { ReviewBookService } from "../services/reviewBookService.js";
import { ReopenBookService } from "../services/reopenBookService.js";
import { RequestReviewService } from "../services/requestReviewService.js";
import { GetAuthorsService } from "../services/getAuthorsService.js";
import { GetCountriesService } from "../services/getCountriesService.js";
import { GetBookTypesService } from "../services/getBookTypesService.js";
import { GetGenresService } from "../services/getGenresService.js";
import { CalculateReadingKPIService } from "../services/calculateReadingKPIService.js";
import { GetAnnualReadingSummaryService } from "../services/getAnnualReadingSummaryService.js";
import { GetBookReadingStatsService } from "../services/getBookReadingStatsService.js";
import { GetReaderProfileService } from "../services/getReaderProfileService.js";
import { RecommendBooksService } from "../services/recommendBooksService.js";
import { AnalyzeBookSynergyService } from "../services/analyzeBookSynergyService.js";
import { AnalyzeAuthorSynergyService } from "../services/analyzeAuthorSynergyService.js";
import { RecommendBooksByFavoriteAuthorsService } from "../services/recommendBooksByFavoriteAuthorsService.js";
import { CreateReadingRouteService } from "../services/createReadingRouteService.js";
import { GetReadingRouteService } from "../services/getReadingRouteService.js";
import { UpdateReadingRouteService } from "../services/updateReadingRouteService.js";
import { AddReadingRouteItemService } from "../services/addReadingRouteItemService.js";
import { UpdateReadingRouteItemService } from "../services/updateReadingRouteItemService.js";
import { RemoveReadingRouteItemService } from "../services/removeReadingRouteItemService.js";
import { config } from "./env.js";

export class DIContainer {
  constructor() {
    this.instances = new Map();
  }

  /**
   * Initialize database client
   */
  _initDatabase() {
    const databaseClient = new PostgresClient({
      connectionString: config.database.connectionString,
    });
    this.instances.set("databaseClient", databaseClient);
  }

  /**
   * Initialize all repositories
   */
  _initRepositories() {
    const databaseClient = this.instances.get("databaseClient");
    const databaseRepository = new DatabaseRepository(databaseClient);
    const bookRepository = new BookRepository(databaseClient);
    const authorRepository = new AuthorRepository(databaseClient);
    const countryRepository = new CountryRepository(databaseClient);
    const bookTypesRepository = new BookTypesRepository(databaseClient);
    const genresRepository = new GenresRepository(databaseClient);
    const readingSessionRepository = new ReadingSessionRepository(
      databaseClient,
    );
    const bookStatusHistoryRepository = new BookStatusHistoryRepository(
      databaseClient,
    );
    const readingStatsRepository = new ReadingStatsRepository(databaseClient);
    const readingRouteRepository = new ReadingRouteRepository(databaseClient);
    const bookCoverStorage = new BookCoverStorage();

    this.instances.set("bookCoverStorage", bookCoverStorage);
    this.instances.set("databaseRepository", databaseRepository);
    this.instances.set("bookRepository", bookRepository);
    this.instances.set("authorRepository", authorRepository);
    this.instances.set("countryRepository", countryRepository);
    this.instances.set("bookTypesRepository", bookTypesRepository);
    this.instances.set("genresRepository", genresRepository);
    this.instances.set("readingSessionRepository", readingSessionRepository);
    this.instances.set(
      "bookStatusHistoryRepository",
      bookStatusHistoryRepository,
    );
    this.instances.set("readingStatsRepository", readingStatsRepository);
    this.instances.set("readingRouteRepository", readingRouteRepository);

    // AI Infrastructure
    const openAIClient = new OpenAIClient(config.openai);
    const aiContextRepository = new AIContextRepository(
      databaseClient,
      bookRepository,
    );

    this.instances.set("openAIClient", openAIClient);
    this.instances.set("aiContextRepository", aiContextRepository);
  }

  /**
   * Initialize all services with their dependencies
   */
  _initServices() {
    const databaseClient = this.instances.get("databaseClient");
    const bookRepository = this.instances.get("bookRepository");
    const authorRepository = this.instances.get("authorRepository");
    const countryRepository = this.instances.get("countryRepository");
    const bookTypesRepository = this.instances.get("bookTypesRepository");
    const genresRepository = this.instances.get("genresRepository");
    const readingSessionRepository = this.instances.get(
      "readingSessionRepository",
    );
    const bookStatusHistoryRepository = this.instances.get(
      "bookStatusHistoryRepository",
    );
    const readingStatsRepository = this.instances.get("readingStatsRepository");
    const readingRouteRepository = this.instances.get("readingRouteRepository");
    const bookCoverStorage = this.instances.get("bookCoverStorage");
    const aiContextRepository = this.instances.get("aiContextRepository");
    const openAIClient = this.instances.get("openAIClient");

    const getBooksService = new GetBooksService(bookRepository);
    const getBookByIdService = new GetBookByIdService(
      bookRepository,
      readingSessionRepository,
    );
    const getBookCoverService = new GetBookCoverService(
      bookRepository,
      bookCoverStorage,
    );
    const createBookService = new CreateBookService(
      databaseClient,
      bookRepository,
      authorRepository,
      countryRepository,
      bookStatusHistoryRepository,
    );
    const logReadingSessionService = new LogReadingSessionService(
      databaseClient,
      bookRepository,
      readingSessionRepository,
      bookStatusHistoryRepository,
    );
    const getRecentReadingSessionService = new GetRecentReadingSessionService(
      readingSessionRepository,
    );
    const updateReadingSessionService = new UpdateReadingSessionService(
      databaseClient,
      bookRepository,
      readingSessionRepository,
      bookStatusHistoryRepository,
    );
    const getBookReadingSessionsService = new GetBookReadingSessionsService(
      bookRepository,
      readingSessionRepository,
    );
    const updateBookService = new UpdateBookService(
      databaseClient,
      bookRepository,
    );
    const reviewBookService = new ReviewBookService(
      databaseClient,
      bookRepository,
      bookStatusHistoryRepository,
      null, // Will be set after getReaderProfileService is created
    );
    const reopenBookService = new ReopenBookService(
      databaseClient,
      bookRepository,
      bookStatusHistoryRepository,
      null, // Will be set after getReaderProfileService is created
    );
    const requestReviewService = new RequestReviewService(
      databaseClient,
      bookRepository,
      bookStatusHistoryRepository,
    );
    const getAuthorsService = new GetAuthorsService(authorRepository);
    const getCountriesService = new GetCountriesService(countryRepository);
    const getBookTypesService = new GetBookTypesService(bookTypesRepository);
    const getGenresService = new GetGenresService(genresRepository);
    const calculateReadingKPIService = new CalculateReadingKPIService(
      bookRepository,
      readingSessionRepository,
    );
    const getBookReadingStatsService = new GetBookReadingStatsService(
      bookRepository,
      readingSessionRepository,
      bookStatusHistoryRepository,
    );
    const getAnnualReadingSummaryService = new GetAnnualReadingSummaryService(
      readingStatsRepository,
    );
    const getReaderProfileService = new GetReaderProfileService(
      aiContextRepository,
      openAIClient,
    );
    const recommendBooksService = new RecommendBooksService(
      getReaderProfileService,
      openAIClient,
      bookRepository,
    );
    const analyzeBookSynergyService = new AnalyzeBookSynergyService(
      getReaderProfileService,
      openAIClient,
      bookRepository,
    );
    const analyzeAuthorSynergyService = new AnalyzeAuthorSynergyService(
      getReaderProfileService,
      openAIClient,
      authorRepository,
      bookRepository,
    );
    const recommendBooksByFavoriteAuthorsService =
      new RecommendBooksByFavoriteAuthorsService(
        getReaderProfileService,
        openAIClient,
        aiContextRepository,
        bookRepository,
      );

    const createReadingRouteService = new CreateReadingRouteService(
      databaseClient,
      readingRouteRepository,
    );
    const getReadingRouteService = new GetReadingRouteService(
      readingRouteRepository,
    );
    const updateReadingRouteService = new UpdateReadingRouteService(
      databaseClient,
      readingRouteRepository,
    );
    const addReadingRouteItemService = new AddReadingRouteItemService(
      databaseClient,
      readingRouteRepository,
      bookRepository,
    );
    const updateReadingRouteItemService = new UpdateReadingRouteItemService(
      databaseClient,
      readingRouteRepository,
    );
    const removeReadingRouteItemService = new RemoveReadingRouteItemService(
      databaseClient,
      readingRouteRepository,
    );

    // Inject getReaderProfileService into services that need it
    reviewBookService.getReaderProfileService = getReaderProfileService;

    this.instances.set("getBooksService", getBooksService);
    this.instances.set("getBookByIdService", getBookByIdService);
    this.instances.set("getBookCoverService", getBookCoverService);
    this.instances.set("createBookService", createBookService);
    this.instances.set("logReadingSessionService", logReadingSessionService);
    this.instances.set(
      "getRecentReadingSessionService",
      getRecentReadingSessionService,
    );
    this.instances.set(
      "updateReadingSessionService",
      updateReadingSessionService,
    );
    this.instances.set(
      "getBookReadingSessionsService",
      getBookReadingSessionsService,
    );
    this.instances.set("updateBookService", updateBookService);
    this.instances.set("reviewBookService", reviewBookService);
    this.instances.set("reopenBookService", reopenBookService);
    this.instances.set("requestReviewService", requestReviewService);
    this.instances.set("getAuthorsService", getAuthorsService);
    this.instances.set("getCountriesService", getCountriesService);
    this.instances.set("getBookTypesService", getBookTypesService);
    this.instances.set("getGenresService", getGenresService);
    this.instances.set(
      "calculateReadingKPIService",
      calculateReadingKPIService,
    );
    this.instances.set(
      "getBookReadingStatsService",
      getBookReadingStatsService,
    );
    this.instances.set(
      "getAnnualReadingSummaryService",
      getAnnualReadingSummaryService,
    );
    this.instances.set("getReaderProfileService", getReaderProfileService);
    this.instances.set("recommendBooksService", recommendBooksService);
    this.instances.set("analyzeBookSynergyService", analyzeBookSynergyService);
    this.instances.set(
      "analyzeAuthorSynergyService",
      analyzeAuthorSynergyService,
    );
    this.instances.set(
      "recommendBooksByFavoriteAuthorsService",
      recommendBooksByFavoriteAuthorsService,
    );
    this.instances.set("createReadingRouteService", createReadingRouteService);
    this.instances.set("getReadingRouteService", getReadingRouteService);
    this.instances.set("updateReadingRouteService", updateReadingRouteService);
    this.instances.set(
      "addReadingRouteItemService",
      addReadingRouteItemService,
    );
    this.instances.set(
      "updateReadingRouteItemService",
      updateReadingRouteItemService,
    );
    this.instances.set(
      "removeReadingRouteItemService",
      removeReadingRouteItemService,
    );
  }

  /**
   * Initialize all controllers with their dependencies
   */
  _initControllers() {
    const getBooksService = this.instances.get("getBooksService");
    const createBookService = this.instances.get("createBookService");
    const getBookByIdService = this.instances.get("getBookByIdService");
    const getBookCoverService = this.instances.get("getBookCoverService");
    const updateBookService = this.instances.get("updateBookService");
    const reviewBookService = this.instances.get("reviewBookService");
    const reopenBookService = this.instances.get("reopenBookService");
    const requestReviewService = this.instances.get("requestReviewService");
    const logReadingSessionService = this.instances.get(
      "logReadingSessionService",
    );
    const getRecentReadingSessionService = this.instances.get(
      "getRecentReadingSessionService",
    );
    const updateReadingSessionService = this.instances.get(
      "updateReadingSessionService",
    );
    const getAuthorsService = this.instances.get("getAuthorsService");
    const getCountriesService = this.instances.get("getCountriesService");
    const getBookTypesService = this.instances.get("getBookTypesService");
    const getGenresService = this.instances.get("getGenresService");
    const calculateReadingKPIService = this.instances.get(
      "calculateReadingKPIService",
    );
    const getBookReadingStatsService = this.instances.get(
      "getBookReadingStatsService",
    );
    const getAnnualReadingSummaryService = this.instances.get(
      "getAnnualReadingSummaryService",
    );
    const recommendBooksService = this.instances.get("recommendBooksService");
    const analyzeBookSynergyService = this.instances.get(
      "analyzeBookSynergyService",
    );
    const analyzeAuthorSynergyService = this.instances.get(
      "analyzeAuthorSynergyService",
    );
    const recommendBooksByFavoriteAuthorsService = this.instances.get(
      "recommendBooksByFavoriteAuthorsService",
    );
    const getReadingRouteService = this.instances.get("getReadingRouteService");
    const createReadingRouteService = this.instances.get(
      "createReadingRouteService",
    );
    const updateReadingRouteService = this.instances.get(
      "updateReadingRouteService",
    );
    const addReadingRouteItemService = this.instances.get(
      "addReadingRouteItemService",
    );
    const updateReadingRouteItemService = this.instances.get(
      "updateReadingRouteItemService",
    );
    const removeReadingRouteItemService = this.instances.get(
      "removeReadingRouteItemService",
    );

    const databaseClient = this.instances.get("databaseClient");
    this.instances.set(
      "healthController",
      new HealthController(databaseClient, this),
    );
    this.instances.set(
      "booksController",
      new BooksController(
        getBooksService,
        getBookByIdService,
        updateBookService,
        reviewBookService,
        reopenBookService,
        requestReviewService,
        createBookService,
        getBookReadingStatsService,
        getBookCoverService,
      ),
    );
    this.instances.set(
      "readingSessionsController",
      new ReadingSessionsController(
        logReadingSessionService,
        getRecentReadingSessionService,
        updateReadingSessionService,
      ),
    );
    this.instances.set(
      "authorsController",
      new AuthorsController(getAuthorsService),
    );
    this.instances.set(
      "bookTypesController",
      new BookTypesController(getBookTypesService),
    );
    this.instances.set(
      "countriesController",
      new CountriesController(getCountriesService),
    );
    this.instances.set(
      "genresController",
      new GenresController(getGenresService),
    );
    this.instances.set(
      "kpiController",
      new KpiController(
        calculateReadingKPIService,
        getAnnualReadingSummaryService,
      ),
    );
    this.instances.set(
      "aiController",
      new AIController(
        recommendBooksService,
        analyzeBookSynergyService,
        analyzeAuthorSynergyService,
        recommendBooksByFavoriteAuthorsService,
      ),
    );
    this.instances.set(
      "readingRoutesController",
      new ReadingRoutesController(
        getReadingRouteService,
        createReadingRouteService,
        updateReadingRouteService,
        addReadingRouteItemService,
        updateReadingRouteItemService,
        removeReadingRouteItemService,
      ),
    );
  }

  /**
   * Bootstrap all dependencies in correct order
   */
  bootstrap() {
    this._initDatabase();
    this._initRepositories();
    this._initServices();
    this._initControllers();
  }

  /**
   * Get controller instance by class
   */
  getController(controllerClass) {
    const controllerName = controllerClass.name;
    const key =
      controllerName.charAt(0).toLowerCase() + controllerName.slice(1);

    const controller = this.instances.get(key);
    if (!controller) {
      throw new Error(`Controller ${controllerName} not found in DI container`);
    }

    return controller;
  }

  /**
   * Get service instance by name
   */
  getService(serviceName) {
    const service = this.instances.get(serviceName);
    if (!service) {
      throw new Error(`Service ${serviceName} not found in DI container`);
    }
    return service;
  }

  /**
   * Get database client
   */
  getDatabase() {
    return this.instances.get("databaseClient");
  }

  /**
   * Get database repository
   */
  getRepository(repositoryName) {
    return this.instances.get(repositoryName);
  }
}
