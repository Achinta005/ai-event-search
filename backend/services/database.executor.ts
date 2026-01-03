// database-executor.service.ts
import { Injectable, Logger } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection as MongoConnection } from 'mongoose';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { StructuredQuery, DatabaseQuery } from '../services/Ai/gemini-query.prompt';

export interface QueryResult {
  source: 'mongo' | 'mysql';
  database: string;
  collection?: string;
  table?: string;
  data: any[];
  count: number;
  executionTime: number;
  query?: string;
}

@Injectable()
export class DatabaseExecutorService {
  private readonly logger = new Logger(DatabaseExecutorService.name);

  constructor(
    @InjectConnection('devcollab') 
    private readonly devcollabConnection: MongoConnection,
    
    @InjectConnection('portfolio') 
    private readonly portfolioConnection: MongoConnection,
    
    @InjectConnection('server') 
    private readonly serverConnection: MongoConnection,
    
    @InjectDataSource() 
    private readonly mysqlDataSource: DataSource,
  ) {
    this.logger.log('DatabaseExecutorService initialized');
  }

  /**
   * Main entry point - handles NEW queries array format and legacy format
   */
  async executeStructuredQuery(
    structuredQuery: StructuredQuery,
    searchId: string,
  ): Promise<QueryResult[]> {
    // NEW: Handle queries array format (cross-database queries)
    if (structuredQuery.queries && structuredQuery.queries.length > 0) {
      return this.executeQueriesArray(structuredQuery.queries, searchId);
    }

    // LEGACY: Handle old format for backward compatibility
    return this.executeLegacyFormat(structuredQuery, searchId);
  }

  /**
   * NEW: Execute queries array format
   */
  private async executeQueriesArray(
    queries: DatabaseQuery[],
    searchId: string,
  ): Promise<QueryResult[]> {
    this.logger.log(
      `[${searchId}] Executing ${queries.length} cross-database queries`,
    );

    const results: QueryResult[] = [];

    for (const query of queries) {
      try {
        if (query.dataSource === 'mongo') {
          const result = await this.executeMongoQueryFromDatabaseQuery(query, searchId);
          results.push(result);
        } else if (query.dataSource === 'mysql') {
          const result = await this.executeMySQLQueryFromDatabaseQuery(query, searchId);
          results.push(result);
        }
      } catch (error) {
        this.logger.error(
          `[${searchId}] Failed to execute ${query.dataSource} query on ${query.database}:`,
          error.message,
        );
        // Add empty result to maintain consistency
        results.push({
          source: query.dataSource,
          database: query.database,
          collection: query.collection,
          table: query.table,
          data: [],
          count: 0,
          executionTime: 0,
        });
      }
    }

    return results;
  }

  /**
   * LEGACY: Execute old format for backward compatibility
   */
  private async executeLegacyFormat(
    structuredQuery: StructuredQuery,
    searchId: string,
  ): Promise<QueryResult[]> {
    const results: QueryResult[] = [];

    if (!structuredQuery.dataSources || structuredQuery.dataSources.length === 0) {
      this.logger.error(`[${searchId}] No dataSources specified in legacy format`);
      return results;
    }

    this.logger.log(
      `[${searchId}] Executing ${structuredQuery.queryType} query (legacy format)`,
    );

    for (const dataSource of structuredQuery.dataSources) {
      try {
        if (dataSource === 'mongo' && structuredQuery.collection) {
          const result = await this.executeMongoQuery(structuredQuery, searchId);
          results.push(result);
        } else if (dataSource === 'mysql' && structuredQuery.table) {
          const result = await this.executeMySQLQuery(structuredQuery, searchId);
          results.push(result);
        }
      } catch (error) {
        this.logger.error(
          `[${searchId}] Failed to execute ${dataSource} query:`,
          error.message,
        );
        results.push({
          source: dataSource,
          database: structuredQuery.database,
          data: [],
          count: 0,
          executionTime: 0,
          collection: structuredQuery.collection,
          table: structuredQuery.table,
        });
      }
    }

    return results;
  }

  /**
   * Get MongoDB connection by database name
   */
  private getMongoConnection(database: string): MongoConnection {
    switch (database) {
      case 'DevCollab':
        return this.devcollabConnection;
      case 'Portfolio':
        return this.portfolioConnection;
      case 'Server':
        return this.serverConnection;
      default:
        this.logger.warn(`Unknown database: ${database}, defaulting to DevCollab`);
        return this.devcollabConnection;
    }
  }

  /**
   * NEW: Execute MongoDB query from DatabaseQuery format
   */
  private async executeMongoQueryFromDatabaseQuery(
    query: DatabaseQuery,
    searchId: string,
  ): Promise<QueryResult> {
    const startTime = Date.now();

    try {
      this.logger.log(
        `[${searchId}] Executing MongoDB query on ${query.database}.${query.collection}`,
      );

      const connection = this.getMongoConnection(query.database);
      const collection = connection.collection(query.collection);

      const filter = this.buildMongoFilterFromDatabaseQuery(query);
      const projection = this.buildProjection(query.expectedFields);

      this.logger.debug(`[${searchId}] MongoDB Filter: ${JSON.stringify(filter)}`);

      let cursor = collection.find(filter);
      
      if (Object.keys(projection).length > 0) {
        cursor = cursor.project(projection);
      }

      cursor = this.applyMongoSorting(cursor, query.collection);

      const data = await cursor.limit(100).toArray();
      const executionTime = Date.now() - startTime;

      this.logger.log(
        `[${searchId}] MongoDB query executed: ${data.length} documents in ${executionTime}ms`,
      );

      return {
        source: 'mongo',
        database: query.database,
        collection: query.collection,
        data,
        count: data.length,
        executionTime,
      };
    } catch (error) {
      this.logger.error(`[${searchId}] MongoDB error:`, error.stack);
      throw new Error(`MongoDB execution failed: ${error.message}`);
    }
  }

  /**
   * NEW: Execute MySQL query from DatabaseQuery format
   */
  private async executeMySQLQueryFromDatabaseQuery(
    query: DatabaseQuery,
    searchId: string,
  ): Promise<QueryResult> {
    const startTime = Date.now();

    try {
      this.logger.log(`[${searchId}] Executing MySQL query on ${query.database}.${query.table}`);

      const fields = query.expectedFields?.length > 0 
        ? query.expectedFields.join(', ') 
        : '*';

      const { conditions, params } = this.buildMySQLConditionsFromDatabaseQuery(query, query.table);

      let sql = `SELECT ${fields} FROM ${query.table}`;
      
      if (conditions.length > 0) {
        sql += ` WHERE ${conditions.join(' AND ')}`;
      }

      sql += ` ORDER BY created_at DESC LIMIT 100`;

      this.logger.debug(`[${searchId}] MySQL Query: ${sql}`);
      this.logger.debug(`[${searchId}] MySQL Params: ${JSON.stringify(params)}`);

      const data = await this.mysqlDataSource.query(sql, params);
      const executionTime = Date.now() - startTime;

      this.logger.log(
        `[${searchId}] MySQL query executed: ${data.length} rows in ${executionTime}ms`,
      );

      return {
        source: 'mysql',
        database: query.database,
        table: query.table,
        data,
        count: data.length,
        executionTime,
        query: sql,
      };
    } catch (error) {
      this.logger.error(`[${searchId}] MySQL error:`, error.stack);
      throw new Error(`MySQL execution failed: ${error.message}`);
    }
  }

  /**
   * Build MongoDB filter from DatabaseQuery
   */
  private buildMongoFilterFromDatabaseQuery(query: DatabaseQuery): any {
    const filter: any = {};

    if (!query.filters) return filter;

    // Handle specific filters
    if (query.filters.username) {
      filter.$or = [
        { username: query.filters.username },
        { 'sender.userName': query.filters.username },
        { owner_username: query.filters.username },
      ];
    }

    if (query.filters.email) {
      filter.email = query.filters.email;
    }

    if (query.filters.name) {
      const nameRegex = new RegExp(query.filters.name, 'i');
      filter.$or = [
        { name: nameRegex },
        { title: nameRegex },
        { username: nameRegex },
      ];
    }

    if (query.filters.id) {
      filter._id = query.filters.id;
    }

    if (query.filters.projectId) {
      filter.projectId = query.filters.projectId;
    }

    if (query.filters.userId) {
      filter.$or = [
        { userId: query.filters.userId },
        { owner_id: query.filters.userId },
        { user_id: query.filters.userId },
      ];
    }

    if (query.filters.keywords && query.filters.keywords.length > 0) {
      // Only add keywords if they're meaningful
      const meaningfulKeywords = query.filters.keywords.filter(k => 
        k.length > 3 && !['user', 'info', 'data', 'give', 'from'].includes(k.toLowerCase())
      );
      
      if (meaningfulKeywords.length > 0) {
        filter.$or = meaningfulKeywords.flatMap(keyword => {
          const regex = new RegExp(keyword, 'i');
          return [
            { title: regex },
            { description: regex },
            { content: regex },
            { name: regex },
          ];
        });
      }
    }

    // Handle date range
    if (query.filters.dateRange) {
      const dateField = this.detectDateField(query.collection);
      
      if (query.filters.dateRange.start === 'recent') {
        filter[dateField] = {
          $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        };
      } else if (query.filters.dateRange.start) {
        filter[dateField] = { $gte: new Date(query.filters.dateRange.start) };
      }

      if (query.filters.dateRange.end) {
        filter[dateField] = {
          ...filter[dateField],
          $lte: new Date(query.filters.dateRange.end),
        };
      }
    }

    return filter;
  }

  /**
   * Build MySQL conditions from DatabaseQuery with table-aware field mapping
   */
  private buildMySQLConditionsFromDatabaseQuery(
    query: DatabaseQuery,
    tableName: string,
  ): { conditions: string[]; params: any[] } {
    const conditions: string[] = [];
    const params: any[] = [];

    if (!query.filters) return { conditions, params };

    // Table-specific field mappings
    const tableFieldMap: Record<string, { 
      hasName: boolean;
      hasDescription: boolean;
      hasTitle: boolean;
      nameFields: string[];
    }> = {
      users: {
        hasName: false,
        hasDescription: false,
        hasTitle: false,
        nameFields: ['firstname', 'lastname', 'username'],
      },
      projects: {
        hasName: true,
        hasDescription: true,
        hasTitle: false,
        nameFields: ['name'],
      },
      project_files: {
        hasName: false,
        hasDescription: true,
        hasTitle: false,
        nameFields: ['original_name'],
      },
      project_collaborators: {
        hasName: false,
        hasDescription: false,
        hasTitle: false,
        nameFields: [],
      },
    };

    const tableFields = tableFieldMap[tableName] || {
      hasName: true,
      hasDescription: true,
      hasTitle: false,
      nameFields: ['name'],
    };

    // Handle ID filter
    if (query.filters.id) {
      conditions.push(`id = ?`);
      params.push(query.filters.id);
    }

    // Handle username filter
    if (query.filters.username) {
      conditions.push(`username = ?`);
      params.push(query.filters.username);
    }

    // Handle email filter
    if (query.filters.email) {
      conditions.push(`email = ?`);
      params.push(query.filters.email);
    }

    // Handle name filter with table-aware field matching
    if (query.filters.name) {
      const nameConditions: string[] = [];
      tableFields.nameFields.forEach(() => {
        nameConditions.push(`?`);
      });
      
      if (nameConditions.length > 0) {
        conditions.push(`(${tableFields.nameFields.map(f => `${f} LIKE ?`).join(' OR ')})`);
        const namePattern = `%${query.filters.name}%`;
        tableFields.nameFields.forEach(() => params.push(namePattern));
      }
    }

    // Handle projectId filter
    if (query.filters.projectId) {
      conditions.push(`(project_id = ? OR id = ?)`);
      params.push(query.filters.projectId, query.filters.projectId);
    }

    // Handle userId filter
    if (query.filters.userId) {
      conditions.push(`(user_id = ? OR id = ? OR owner_id = ?)`);
      params.push(query.filters.userId, query.filters.userId, query.filters.userId);
    }

    // Handle keywords with table-aware fields
    if (query.filters.keywords && query.filters.keywords.length > 0) {
      // Filter out meaningless keywords
      const meaningfulKeywords = query.filters.keywords.filter(k => 
        k.length > 3 && !['user', 'info', 'data', 'give', 'from', 'databases'].includes(k.toLowerCase())
      );
      
      if (meaningfulKeywords.length > 0) {
        const searchFields: string[] = [];
        if (tableFields.hasName) searchFields.push('name');
        if (tableFields.hasDescription) searchFields.push('description');
        if (tableFields.hasTitle) searchFields.push('title');

        if (searchFields.length > 0) {
          const keywordConditions = meaningfulKeywords.map(() => {
            return `(${searchFields.map(f => `${f} LIKE ?`).join(' OR ')})`;
          });
          conditions.push(`(${keywordConditions.join(' OR ')})`);
          
          meaningfulKeywords.forEach(keyword => {
            const pattern = `%${keyword}%`;
            searchFields.forEach(() => params.push(pattern));
          });
        }
      }
    }

    // Handle date range
    if (query.filters.dateRange) {
      if (query.filters.dateRange.start === 'recent') {
        conditions.push(`created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)`);
      } else if (query.filters.dateRange.start === 'last_week') {
        conditions.push(`created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)`);
      } else if (query.filters.dateRange.start) {
        conditions.push(`created_at >= ?`);
        params.push(query.filters.dateRange.start);
      }

      if (query.filters.dateRange.end) {
        conditions.push(`created_at <= ?`);
        params.push(query.filters.dateRange.end);
      }
    }

    return { conditions, params };
  }

  /**
   * LEGACY: Execute MongoDB query (old format)
   */
  private async executeMongoQuery(
    query: StructuredQuery,
    searchId: string,
  ): Promise<QueryResult> {
    const startTime = Date.now();

    try {
      const connection = this.getMongoConnection(query.database);
      const collection = connection.collection(query.collection);

      const filter = this.buildMongoFilterLegacy(query);
      const projection = this.buildProjection(query.expectedFields);

      let cursor = collection.find(filter);
      
      if (Object.keys(projection).length > 0) {
        cursor = cursor.project(projection);
      }

      cursor = this.applyMongoSorting(cursor, query.collection);

      const data = await cursor.limit(100).toArray();
      const executionTime = Date.now() - startTime;

      return {
        source: 'mongo',
        database: query.database,
        collection: query.collection,
        data,
        count: data.length,
        executionTime,
      };
    } catch (error) {
      this.logger.error(`[${searchId}] MongoDB error:`, error.stack);
      throw new Error(`MongoDB execution failed: ${error.message}`);
    }
  }

  /**
   * LEGACY: Execute MySQL query (old format)
   */
  private async executeMySQLQuery(
    query: StructuredQuery,
    searchId: string,
  ): Promise<QueryResult> {
    const startTime = Date.now();

    try {
      const fields = query.expectedFields?.length > 0 
        ? query.expectedFields.join(', ') 
        : '*';

      const { conditions, params } = this.buildMySQLConditionsLegacy(query);

      let sql = `SELECT ${fields} FROM ${query.table}`;
      
      if (conditions.length > 0) {
        sql += ` WHERE ${conditions.join(' AND ')}`;
      }

      sql += ` ORDER BY created_at DESC LIMIT 100`;

      const data = await this.mysqlDataSource.query(sql, params);
      const executionTime = Date.now() - startTime;

      return {
        source: 'mysql',
        database: query.database,
        table: query.table,
        data,
        count: data.length,
        executionTime,
        query: sql,
      };
    } catch (error) {
      this.logger.error(`[${searchId}] MySQL error:`, error.stack);
      throw new Error(`MySQL execution failed: ${error.message}`);
    }
  }

  private buildMongoFilterLegacy(query: StructuredQuery): any {
    const filter: any = {};
    if (!query.filters) return filter;

    if (query.filters.username) {
      filter.username = query.filters.username;
    }
    if (query.filters.email) {
      filter.email = query.filters.email;
    }
    if (query.filters.name) {
      filter.name = new RegExp(query.filters.name, 'i');
    }

    return filter;
  }

  private buildMySQLConditionsLegacy(query: StructuredQuery): {
    conditions: string[];
    params: any[];
  } {
    const conditions: string[] = [];
    const params: any[] = [];

    if (!query.filters) return { conditions, params };

    if (query.filters.username) {
      conditions.push(`username = ?`);
      params.push(query.filters.username);
    }
    if (query.filters.email) {
      conditions.push(`email = ?`);
      params.push(query.filters.email);
    }

    return { conditions, params };
  }

  private buildProjection(expectedFields?: string[]): any {
    const projection: any = {};
    
    if (expectedFields && expectedFields.length > 0) {
      expectedFields.forEach(field => {
        projection[field] = 1;
      });
    }

    return projection;
  }

  private applyMongoSorting(cursor: any, collection: string): any {
    const dateField = this.detectDateField(collection);
    
    try {
      return cursor.sort({ [dateField]: -1 });
    } catch {
      return cursor;
    }
  }

  private detectDateField(collection: string): string {
    const dateFieldMap: Record<string, string> = {
      chatmessages: 'createdAt',
      Blog_data: 'date',
      projectmodel: 'created_at',
      individual_skills: 'created_at',
      anime_details: 'created_at',
      usernames: 'created_at',
      documents: 'created_at',
      contact_info: 'created_at',
    };

    return dateFieldMap[collection] || 'created_at';
  }
}