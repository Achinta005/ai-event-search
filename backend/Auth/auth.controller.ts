import {
  Controller,
  Post,
  Body,
  BadRequestException,
  Res,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { Response, Request } from 'express';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('ai_event')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('auth/register')
  async register(@Body() body: any) {
    const { email, password } = body || {};
    if (!email || !password) {
      throw new BadRequestException('Email and password are required');
    }
    console.log(email, password);
    return this.authService.register(email, password);
  }

  @Post('auth/login')
  async login(@Body() body: any, @Res({ passthrough: true }) res: Response) {
    const { email, password } = body || {};
    if (!email || !password) {
      throw new BadRequestException('Email and password are required');
    }
    return this.authService.login(email, password, res);
  }

  @Post('auth/refresh')
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.refreshToken;
    if (!refreshToken) {
      throw new BadRequestException('Refresh token not found');
    }
    return this.authService.refresh(refreshToken, res);
  }

  @Post('auth/logout')
  @UseGuards(JwtAuthGuard)
  async logout(
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const userId = req.user?.sub;
    if (!userId) {
      throw new BadRequestException('User not found');
    }
    
    await this.authService.logout(userId, res);
    
    return {
      message: 'Logged out successfully',
    };
  }
}