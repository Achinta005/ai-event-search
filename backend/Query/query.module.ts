import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from '../Auth/guards/jwt-auth.guard';
import { QueryController } from './query.controller';
import { QueryService } from './query.service';
import { GroqAiService } from '../services/Ai/ai-query.service';
import {
  DatabaseExecutorService,
  QueryResult,
} from '../services/database.executor';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET,
    }),
    MongooseModule.forFeature([], 'devcollab'),
    MongooseModule.forFeature([], 'portfolio'),
    MongooseModule.forFeature([], 'server'),

    // Import TypeORM for MySQL (empty array is fine)
    TypeOrmModule.forFeature([]),
  ],
  controllers: [QueryController],
  providers: [
    JwtAuthGuard,
    GroqAiService,
    QueryService,
    DatabaseExecutorService,
  ],
  exports: [QueryService],
})
export class QueryModule {}
