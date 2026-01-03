import { Controller, Get, Query, Req, Res, BadRequestException } from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryService } from './query.service';
import { JwtAuthGuard } from '../Auth/guards/jwt-auth.guard';
import { UseGuards } from '@nestjs/common';

@UseGuards(JwtAuthGuard)
@Controller('ai_event')
export class QueryController {
  constructor(private readonly searchService: QueryService) {}

  /**
   * GET /search?query=concerts+in+NYC
   * Streams AI interpretation via SSE
   */
  @Get('search')
  @UseGuards(JwtAuthGuard)
  async streamSearch(
    @Query('query') query: string,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const userId = req.user?.sub;

    if (!query || query.trim().length === 0) {
      throw new BadRequestException('Query parameter is required');
    }

    console.log(`[SEARCH] User ${userId} query: "${query}"`);

    // Set SSE headers - IMPORTANT: Must be set before any write
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

    // Important: Flush headers immediately
    res.flushHeaders();

    try {
      // Start the search and stream results
      await this.searchService.executeSearch(query, userId, res);
    } catch (error) {
      console.error('[SEARCH] Error:', error);

      if (!res.writableEnded) {
        res.write(`event: error\n`);
        res.write(
          `data: ${JSON.stringify({
            message: error.message || 'Search failed',
            phase: 'ai_interpretation',
          })}\n\n`,
        );
        res.end();
      }
    }
  }
}