import { Module } from '@nestjs/common';
import { AuthModule } from './Auth/auth.module';
import { QueryModule } from './Query/query.module';

@Module({
  imports: [AuthModule, QueryModule],
})
export class AI_EVENT_SEARCH {}
