// query.service.ts - FIXED
import { Injectable, Logger } from '@nestjs/common';
import { Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { GroqAiService } from '../services/Ai/ai-query.service';
import {
  DatabaseExecutorService,
  QueryResult,
} from '../services/database.executor';
import { StructuredQuery } from '../services/Ai/gemini-query.prompt';

@Injectable()
export class QueryService {
  private readonly logger = new Logger(QueryService.name);

  constructor(
    private readonly groqAiService: GroqAiService,
    private readonly databaseExecutor: DatabaseExecutorService,
  ) {
    this.logger.log('QueryService initialized');
  }

  async executeSearch(
    query: string,
    userId: string,
    res: Response,
  ): Promise<void> {
    const searchId = uuidv4();

    this.logger.log(`[${searchId}] Starting search for user: ${userId}`);
    this.logger.debug(`[${searchId}] Query: "${query}"`);

    try {
      // ==================== STEP 1: Start ====================
      this.sendEvent(res, 'start', {
        searchId,
        message: 'Processing your query...',
        timestamp: new Date().toISOString(),
      });

      // ==================== STEP 2: AI Interpretation ====================
      this.sendEvent(res, 'progress', {
        phase: 'ai_interpretation',
        message: 'AI is interpreting your query...',
      });

      this.logger.log(`[${searchId}] Calling Groq AI for interpretation...`);
      const structuredQuery = await this.groqAiService.interpretQuery(query);

      this.logger.log(
        `[${searchId}] ===== GROQ AI RESPONSE =====\n${JSON.stringify(structuredQuery, null, 2)}`,
      );

      // NEW: Extract data sources from either format
      const dataSources = this.extractDataSources(structuredQuery);
      const databaseList = this.extractDatabases(structuredQuery);

      this.sendEvent(res, 'ai_interpretation', {
        database: structuredQuery.database || databaseList.join(', '),
        queryType: structuredQuery.queryType,
        targetEntity: structuredQuery.targetEntity,
        dataSources: dataSources,
        databases: databaseList,
        queryCount: structuredQuery.queries?.length || 1,
        structuredQuery: structuredQuery,
      });

      // ==================== STEP 3: Database Execution ====================
      this.sendEvent(res, 'progress', {
        phase: 'database_execution',
        message: this.buildExecutionMessage(structuredQuery, dataSources),
      });

      this.logger.log(`[${searchId}] Executing database queries...`);
      const queryResults: QueryResult[] =
        await this.databaseExecutor.executeStructuredQuery(
          structuredQuery,
          searchId,
        );

      // Send execution results
      this.sendEvent(res, 'database_results', {
        results: queryResults.map((r) => ({
          source: r.source,
          database: r.database,
          collection: r.collection,
          table: r.table,
          count: r.count,
          executionTime: r.executionTime,
        })),
        totalRecords: queryResults.reduce((sum, r) => sum + r.count, 0),
      });

      // ==================== STEP 4: AI Summarization ====================
      if (queryResults.some((r) => r.count > 0)) {
        this.sendEvent(res, 'progress', {
          phase: 'ai_summarization',
          message: 'AI is analyzing the results...',
        });

        this.logger.log(`[${searchId}] Calling Groq AI for summarization...`);
        const summary = await this.groqAiService.summarizeResults(
          query,
          structuredQuery,
          queryResults,
        );

        this.sendEvent(res, 'ai_summary', {
          summary: summary.text,
          insights: summary.insights,
          recommendations: summary.recommendations,
        });
      } else {
        this.sendEvent(res, 'ai_summary', {
          summary: 'No results found for your query.',
          insights: [
            'No data matched your search criteria',
            'Try adjusting your search terms or filters',
            'Verify that the data exists in the specified databases',
          ],
          recommendations: [
            'Broaden your search criteria',
            'Check entity names or IDs for accuracy',
            'Try searching in different databases',
          ],
        });
      }

      // ==================== STEP 5: Send Raw Data ====================
      this.sendEvent(res, 'final_results', {
        rawData: queryResults.map((r) => ({
          source: r.source,
          database: r.database,
          collection: r.collection,
          table: r.table,
          count: r.count,
          data: r.data,
        })),
      });

      // ==================== STEP 6: Complete ====================
      this.sendEvent(res, 'complete', {
        message: 'Search complete',
        searchId,
        timestamp: new Date().toISOString(),
      });

      res.end();
    } catch (error) {
      this.logger.error(
        `[${searchId}] Error during search execution:`,
        error.stack,
      );

      if (!res.writableEnded) {
        this.sendEvent(res, 'error', {
          message: error.message || 'Search failed',
          phase: this.getErrorPhase(error.message),
          timestamp: new Date().toISOString(),
        });
        res.end();
      }
    }
  }

  /**
   * NEW: Extract data sources from either queries array or legacy format
   */
  private extractDataSources(structuredQuery: StructuredQuery): string[] {
    // NEW format: extract from queries array
    if (structuredQuery.queries && structuredQuery.queries.length > 0) {
      const sources = new Set<string>();
      structuredQuery.queries.forEach(q => sources.add(q.dataSource));
      return Array.from(sources);
    }

    // LEGACY format: use dataSources field
    return structuredQuery.dataSources || [];
  }

  /**
   * NEW: Extract database names from either format
   */
  private extractDatabases(structuredQuery: StructuredQuery): string[] {
    // NEW format: extract from queries array
    if (structuredQuery.queries && structuredQuery.queries.length > 0) {
      const databases = new Set<string>();
      structuredQuery.queries.forEach(q => databases.add(q.database));
      return Array.from(databases);
    }

    // LEGACY format: use database field
    return structuredQuery.database ? [structuredQuery.database] : [];
  }

  /**
   * NEW: Build execution message based on query format
   */
  private buildExecutionMessage(
    structuredQuery: StructuredQuery,
    dataSources: string[],
  ): string {
    if (structuredQuery.queries && structuredQuery.queries.length > 0) {
      const dbCount = this.extractDatabases(structuredQuery).length;
      return `Querying ${structuredQuery.queries.length} source(s) across ${dbCount} database(s)...`;
    }

    if (dataSources.length > 0) {
      return `Querying ${dataSources.join(' and ')}...`;
    }

    return 'Executing database query...';
  }

  private sendEvent(res: Response, eventType: string, data: any): void {
    try {
      if (res && !res.writableEnded) {
        res.write(`event: ${eventType}\n`);
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      }
    } catch (error) {
      this.logger.error(`Failed to send event '${eventType}':`, error.message);
    }
  }

  private getErrorPhase(errorMessage: string): string {
    if (errorMessage?.includes('MySQL') || errorMessage?.includes('MongoDB')) {
      return 'database_execution';
    }
    if (errorMessage?.includes('summarize') || errorMessage?.includes('Groq')) {
      return 'ai_summarization';
    }
    return 'ai_interpretation';
  }
}