// groq-ai.service.ts - FIXED VERSION
import { Injectable, Logger } from '@nestjs/common';
import { buildGeminiQueryPrompt, StructuredQuery, DatabaseQuery } from './gemini-query.prompt';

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

export interface SummaryResult {
  text: string;
  insights: string[];
  recommendations: string[];
}

@Injectable()
export class GroqAiService {
  private readonly logger = new Logger(GroqAiService.name);

  async interpretQuery(naturalQuery: string): Promise<StructuredQuery> {
    this.logger.log(`[Groq] Interpreting query: "${naturalQuery}"`);

    try {
      const prompt = buildGeminiQueryPrompt(naturalQuery);
      const structuredQuery = await this.callGroqForQuery(prompt);

      // Validate the structured query
      this.validateStructuredQuery(structuredQuery);

      this.logger.debug(
        `[Groq] Structured Query: ${JSON.stringify(structuredQuery, null, 2)}`,
      );

      return structuredQuery;
    } catch (error) {
      this.logger.error('[Groq] Failed to interpret query', error);
      return this.fallbackParsing(naturalQuery);
    }
  }

  private async callGroqForQuery(prompt: string): Promise<StructuredQuery> {
    const startTime = Date.now();

    const requestBody = {
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content:
            'You are a database query interpreter. You must respond ONLY with valid JSON matching the StructuredQuery interface. No markdown, no explanations, just pure JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.2,
      max_tokens: 2000,
      response_format: { type: 'json_object' },
    };

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify(requestBody),
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(
        `Groq API error: ${errorData.error?.message || 'Unknown error'}`,
      );
    }

    const data = await response.json();

    if (!data.choices?.[0]?.message?.content) {
      throw new Error('Invalid Groq API response structure');
    }

    const rawText = data.choices[0].message.content;

    const elapsed = Date.now() - startTime;
    this.logger.debug(
      `[Groq] Query Response: ${data.usage?.total_tokens || 'N/A'} tokens in ${elapsed}ms`,
    );

    return this.parseGroqResponse(rawText);
  }

  private parseGroqResponse(text: string): StructuredQuery {
    let cleanText = text.trim();

    cleanText = cleanText.replace(/```json\s*/g, '').replace(/```\s*/g, '');

    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      cleanText = jsonMatch[0];
    }

    try {
      const parsed = JSON.parse(cleanText);
      return parsed as StructuredQuery;
    } catch (error) {
      this.logger.error('[Groq] Invalid JSON received:', cleanText);
      throw new Error(`Failed to parse Groq response: ${error.message}`);
    }
  }

  private validateStructuredQuery(query: StructuredQuery): void {
    if (!query.queryType) {
      throw new Error('Missing queryType in structured query');
    }

    if (!query.targetEntity) {
      throw new Error('Missing targetEntity in structured query');
    }

    // NEW: Accept queries array format
    if (query.queries && query.queries.length > 0) {
      // Validate each sub-query
      for (const subQuery of query.queries) {
        if (!subQuery.database || !subQuery.dataSource) {
          this.logger.warn('[Groq] Sub-query missing required fields');
        }
      }
      return; // Queries array is valid
    }

    // LEGACY: Validate old format
    if (!query.database && query.queryType !== 'cross_database_query') {
      throw new Error('Missing database in structured query');
    }

    if (!query.dataSources || query.dataSources.length === 0) {
      throw new Error('Missing dataSources in structured query');
    }
  }

  /**
   * FIXED: Enhanced fallback parsing that detects "all databases" intent
   */
  private fallbackParsing(query: string): StructuredQuery {
    const lower = query.toLowerCase();

    this.logger.warn(`[Groq] Using fallback parsing for: "${query}"`);

    // NEW: Detect "all databases" intent
    const wantsAllDatabases = 
      lower.includes('all databases') ||
      lower.includes('all info') ||
      lower.includes('all data') ||
      lower.includes('everything');

    // Extract username/email/id with IMPROVED regex that avoids common words
    const usernameMatch = query.match(
      /(?:user|username|about|for|of)\s+([a-zA-Z][a-zA-Z0-9_]{2,})/i,
    );
    const emailMatch = query.match(
      /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/i,
    );
    
    // Extract actual identifier, not words like "info", "data", "user"
    let extractedUsername: string | undefined;
    if (usernameMatch) {
      const candidate = usernameMatch[1].toLowerCase();
      // Exclude common words that aren't usernames
      if (!['info', 'data', 'from', 'user', 'give', 'show', 'list'].includes(candidate)) {
        extractedUsername = usernameMatch[1];
      }
    }

    const extractedEmail = emailMatch ? emailMatch[1] : undefined;

    // If asking for "all info from all databases" about a user
    if (wantsAllDatabases && (extractedUsername || extractedEmail)) {
      return this.buildCrossDatabaseUserQuery(extractedUsername, extractedEmail);
    }

    // Detect single database queries
    let queryType: StructuredQuery['queryType'] = 'general_search';
    let targetEntity = 'data';
    let database: StructuredQuery['database'] = 'DevCollab';
    let dataSources: Array<'mysql' | 'mongo'> = ['mysql'];
    let collection: string | undefined;
    let table: string | undefined;

    if (lower.includes('user') || lower.includes('data of') || lower.includes('details of')) {
      queryType = 'user_data';
      targetEntity = 'user';
      database = 'DevCollab';
      table = 'users';
      dataSources = ['mysql'];
    } else if (lower.includes('project') && !lower.includes('portfolio')) {
      queryType = 'project_data';
      targetEntity = 'project';
      database = 'DevCollab';
      table = 'projects';
      dataSources = ['mysql'];
    } else if (lower.includes('chat') || lower.includes('message')) {
      queryType = 'chat_history';
      targetEntity = 'chat';
      database = 'DevCollab';
      collection = 'chatmessages';
      dataSources = ['mongo'];
    } else if (lower.includes('blog') || lower.includes('post')) {
      queryType = 'blog_query';
      targetEntity = 'blog';
      database = 'Portfolio';
      collection = 'Blog_data';
      dataSources = ['mongo'];
    } else if (lower.includes('skill')) {
      queryType = 'skill_query';
      targetEntity = 'skill';
      database = 'Portfolio';
      collection = 'individual_skills';
      dataSources = ['mongo'];
    } else if (lower.includes('anime')) {
      queryType = 'anime_query';
      targetEntity = 'anime';
      database = 'Server';
      collection = 'anime_details';
      dataSources = ['mongo'];
    }

    // Build filters WITHOUT meaningless keywords
    const filters: StructuredQuery['filters'] = {};

    if (extractedUsername) filters.username = extractedUsername;
    if (extractedEmail) filters.email = extractedEmail;

    // Only add meaningful keywords
    const words = query.split(' ');
    const meaningfulKeywords = words.filter(w => 
      w.length > 3 && 
      !this.isCommonWord(w) &&
      !['info', 'data', 'from', 'databases'].includes(w.toLowerCase())
    );

    if (meaningfulKeywords.length > 0) {
      filters.keywords = meaningfulKeywords;
    }

    const expectedFields = this.getDefaultFieldsForEntity(targetEntity, database);

    return {
      queryType,
      targetEntity,
      database,
      collection,
      table,
      filters,
      dataSources,
      expectedFields,
    };
  }

  /**
   * NEW: Build cross-database query for user info
   */
  private buildCrossDatabaseUserQuery(
    username?: string,
    email?: string,
  ): StructuredQuery {
    this.logger.log(`[Groq] Building cross-database user query for: ${username || email}`);

    const queries: DatabaseQuery[] = [];

    // Query 1: DevCollab MySQL users table
    queries.push({
      database: 'DevCollab',
      table: 'users',
      dataSource: 'mysql',
      filters: username ? { username } : { email },
      expectedFields: ['id', 'username', 'firstname', 'lastname', 'email', 'profile', 'last_active', 'created_at'],
    });

    // Query 2: Server usernames collection
    if (username) {
      queries.push({
        database: 'Server',
        collection: 'usernames',
        dataSource: 'mongo',
        filters: { username },
        expectedFields: ['username', 'email', 'role', 'created_at'],
      });

      // Query 3: Server documents by owner
      queries.push({
        database: 'Server',
        collection: 'documents',
        dataSource: 'mongo',
        filters: { owner_username: username },
        expectedFields: ['doc_id', 'title', 'content', 'created_at'],
      });
    }

    // Query 4: Portfolio contact_info (by name or email)
    queries.push({
      database: 'Portfolio',
      collection: 'contact_info',
      dataSource: 'mongo',
      filters: username ? { name: username } : { email },
      expectedFields: ['name', 'email', 'subject', 'message', 'created_at'],
    });

    // Query 5: Server contact_info
    queries.push({
      database: 'Server',
      collection: 'contact_info',
      dataSource: 'mongo',
      filters: username ? { name: username } : { email },
      expectedFields: ['name', 'email', 'subject', 'message', 'created_at'],
    });

    return {
      queryType: 'cross_database_query',
      targetEntity: 'user',
      queries,
    };
  }

  private isCommonWord(word: string): boolean {
    const commonWords = new Set([
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for',
      'of', 'with', 'by', 'from', 'up', 'about', 'into', 'through', 'during',
      'show', 'get', 'give', 'find', 'search', 'list', 'all',
    ]);
    return commonWords.has(word.toLowerCase());
  }

  private getDefaultFieldsForEntity(
    entity: string,
    database: StructuredQuery['database'],
  ): string[] {
    const fieldMap: Record<string, string[]> = {
      user: ['id', 'username', 'firstname', 'lastname', 'email', 'created_at'],
      project: ['id', 'name', 'description', 'owner_id', 'created_at'],
      file: ['id', 'original_name', 'file_type', 'file_size', 'uploaded_by', 'created_at'],
      chat: ['sender', 'content', 'type', 'createdAt'],
      blog: ['post_id', 'title', 'excerpt', 'slug', 'tags', 'date'],
      skill: ['skill_name', 'category', 'proficiency', 'description'],
      anime: ['title_english', 'title_romaji', 'genres', 'average_score', 'status'],
    };

    return fieldMap[entity] || ['id', 'name', 'created_at'];
  }

  getQueryStatistics(query: StructuredQuery): {
    complexity: 'simple' | 'medium' | 'complex';
    estimatedTables: number;
    requiresJoins: boolean;
  } {
    const hasJoins = query.joins && query.joins.length > 0;
    const hasMultipleSources = (query.dataSources?.length || 0) > 1;
    const isCrossDatabase = query.queryType === 'cross_database_query';
    const queryCount = query.queries?.length || 1;

    let complexity: 'simple' | 'medium' | 'complex' = 'simple';
    if (hasJoins || hasMultipleSources || isCrossDatabase) complexity = 'medium';
    if (queryCount > 3 || (isCrossDatabase && hasJoins)) complexity = 'complex';

    return {
      complexity,
      estimatedTables: queryCount,
      requiresJoins: hasJoins,
    };
  }

  async summarizeResults(
    originalQuery: string,
    structuredQuery: StructuredQuery,
    queryResults: QueryResult[],
  ): Promise<SummaryResult> {
    this.logger.log(`[Groq] Summarizing results for query: "${originalQuery}"`);

    try {
      const totalRecords = queryResults.reduce((sum, r) => sum + r.count, 0);

      const resultsByDatabase = queryResults.reduce(
        (acc, result) => {
          const db = result.database || 'Unknown';
          if (!acc[db]) {
            acc[db] = [];
          }
          acc[db].push(result);
          return acc;
        },
        {} as Record<string, QueryResult[]>,
      );

      const prompt = this.buildSummaryPrompt(
        originalQuery,
        structuredQuery,
        totalRecords,
        resultsByDatabase,
      );

      const summary = await this.callGroqForSummary(prompt);

      this.logger.debug(
        `[Groq] Summary generated: ${summary.insights.length} insights, ${summary.recommendations.length} recommendations`,
      );

      return summary;
    } catch (error) {
      this.logger.error('[Groq] Failed to generate summary', error);
      return this.fallbackSummary(originalQuery, queryResults);
    }
  }

  private buildSummaryPrompt(
    originalQuery: string,
    structuredQuery: StructuredQuery,
    totalRecords: number,
    resultsByDatabase: Record<string, QueryResult[]>,
  ): string {
    const isCrossDatabase = structuredQuery.queryType === 'cross_database_query';
    const databaseCount = Object.keys(resultsByDatabase).length;

    return `
You are a data analyst. The user asked: "${originalQuery}"

${
  isCrossDatabase
    ? `This was a CROSS-DATABASE query that searched across ${databaseCount} database(s).`
    : `This was a single database query targeting ${structuredQuery.database}.`
}

Database Results:
${Object.entries(resultsByDatabase)
  .map(
    ([db, results]) =>
      `- **${db}**: ${results.reduce((sum, r) => sum + r.count, 0)} record(s) from ${results.length} source(s)`,
  )
  .join('\n')}

Total records found: ${totalRecords}

Sample Data:
${JSON.stringify(
  Object.entries(resultsByDatabase).map(([db, results]) => ({
    database: db,
    sources: results.map((r) => ({
      type: r.source,
      collection: r.collection,
      table: r.table,
      count: r.count,
      sample: r.data.slice(0, 2),
    })),
  })),
  null,
  2,
)}

Provide a comprehensive analysis with:

1. **Aggregated Overview**: 2-3 sentences summarizing all findings${isCrossDatabase ? ' across databases' : ''}
2. **Key Insights**: 3-5 bullet points highlighting patterns, findings, and data quality
3. **Recommendations**: 2-3 actionable suggestions

${isCrossDatabase ? 'IMPORTANT: Synthesize and connect data from multiple databases.' : ''}

Return ONLY valid JSON with no markdown:
{
  "text": "comprehensive summary here",
  "insights": ["insight 1", "insight 2", "insight 3"],
  "recommendations": ["recommendation 1", "recommendation 2"]
}
`;
  }

  private async callGroqForSummary(prompt: string): Promise<SummaryResult> {
    const startTime = Date.now();

    const requestBody = {
      model: 'llama-3.3-70b-versatile',
      messages: [
        {
          role: 'system',
          content:
            'You are a data analyst providing comprehensive summaries. Respond ONLY with valid JSON. No markdown, no code blocks, just pure JSON.',
        },
        {
          role: 'user',
          content: prompt,
        },
      ],
      temperature: 0.3,
      max_tokens: 1500,
      response_format: { type: 'json_object' },
    };

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify(requestBody),
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(
        `Groq API error: ${errorData.error?.message || 'Unknown error'}`,
      );
    }

    const data = await response.json();

    if (!data.choices?.[0]?.message?.content) {
      throw new Error('Invalid Groq API response structure');
    }

    const rawText = data.choices[0].message.content;

    const elapsed = Date.now() - startTime;
    this.logger.debug(
      `[Groq] Summary Response: ${data.usage?.total_tokens || 'N/A'} tokens in ${elapsed}ms`,
    );

    return this.parseSummaryResponse(rawText);
  }

  private parseSummaryResponse(text: string): SummaryResult {
    let cleanText = text.trim();

    cleanText = cleanText.replace(/```json\s*/g, '').replace(/```\s*/g, '');

    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      cleanText = jsonMatch[0];
    }

    try {
      const parsed = JSON.parse(cleanText);
      
      if (!parsed.text || !Array.isArray(parsed.insights) || !Array.isArray(parsed.recommendations)) {
        throw new Error('Invalid summary structure');
      }

      return {
        text: parsed.text,
        insights: parsed.insights,
        recommendations: parsed.recommendations,
      };
    } catch (error) {
      this.logger.error('[Groq] Failed to parse summary response:', cleanText);
      throw new Error(`Failed to parse summary: ${error.message}`);
    }
  }

  private fallbackSummary(
    originalQuery: string,
    queryResults: QueryResult[],
  ): SummaryResult {
    this.logger.warn('[Groq] Using fallback summary generation');

    const totalRecords = queryResults.reduce((sum, r) => sum + r.count, 0);
    const databases = [...new Set(queryResults.map(r => r.database))].join(', ');

    return {
      text: `Found ${totalRecords} record(s) across ${queryResults.length} source(s) in ${databases}.`,
      insights: [
        `Total of ${totalRecords} records retrieved`,
        `Data sourced from: ${databases}`,
        queryResults.length > 1
          ? 'Results aggregated from multiple sources'
          : 'Single source query',
      ],
      recommendations: [
        totalRecords > 0
          ? 'Review the returned data for relevant information'
          : 'Try refining your query with more specific filters',
        'Consider adding specific identifiers for better results',
      ],
    };
  }
}