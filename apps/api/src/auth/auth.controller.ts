import { Controller, Post, Body, UsePipes, ValidationPipe, UseGuards, HttpException, HttpStatus, Request } from '@nestjs/common';
import { LoginDto, RegisterDto } from '@repo/types';
import { AuthService } from './auth.service';
import { RateLimitGuard } from './rate-limit.guard';

@Controller('auth')
export class AuthController {
    constructor(
        private readonly authService: AuthService,
        private readonly rateLimitGuard: RateLimitGuard
    ) {}

    @Post('register')
    @UsePipes(new ValidationPipe({ 
        whitelist: true, 
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (errors) => {
            const messages = errors.map(error => 
                Object.values(error.constraints || {}).join(', ')
            ).join('; ');
            return new HttpException(
                {
                    statusCode: HttpStatus.BAD_REQUEST,
                    message: messages || 'Validation failed',
                    error: 'Bad Request',
                },
                HttpStatus.BAD_REQUEST,
            );
        }
    }))
    register(@Body() dto: RegisterDto) {
        return this.authService.register(dto);
    }

    @Post('login')
    @UseGuards(RateLimitGuard)
    @UsePipes(new ValidationPipe({ 
        whitelist: true, 
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (errors) => {
            const messages = errors.map(error => 
                Object.values(error.constraints || {}).join(', ')
            ).join('; ');
            return new HttpException(
                {
                    statusCode: HttpStatus.BAD_REQUEST,
                    message: messages || 'Validation failed',
                    error: 'Bad Request',
                },
                HttpStatus.BAD_REQUEST,
            );
        }
    }))
    login(@Body() dto: LoginDto) {
        return this.authService.login(dto);
    }

    @Post('refresh')
    refresh(@Body() body: { refreshToken: string }) {
        if (!body.refreshToken) {
            throw new HttpException(
                {
                    statusCode: HttpStatus.BAD_REQUEST,
                    message: 'Refresh token is required',
                    error: 'Bad Request',
                },
                HttpStatus.BAD_REQUEST,
            );
        }
        return this.authService.refresh(body.refreshToken);
    }

    // Development endpoint to reset rate limit
    @Post('reset-rate-limit')
    resetRateLimit(@Body() body: { ip?: string }, @Request() req: any) {
        if (process.env.NODE_ENV === 'production') {
            throw new HttpException(
                {
                    statusCode: HttpStatus.FORBIDDEN,
                    message: 'This endpoint is only available in development',
                    error: 'Forbidden',
                },
                HttpStatus.FORBIDDEN,
            );
        }
        
        if (body.ip) {
            this.rateLimitGuard.resetForIp(body.ip);
        } else {
            // If no IP provided, clear all or use request IP
            const ip = req.ip || req.connection.remoteAddress || 'unknown';
            this.rateLimitGuard.resetForIp(ip);
        }
        
        return { message: 'Rate limit reset successfully' };
    }
}
