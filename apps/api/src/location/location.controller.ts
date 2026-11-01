import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { LocationService } from './location.service';
import { LocationRateLimitGuard } from './location-rate-limit.guard';

// Публічний маршрут: екран входу питає країну ще до автентифікації.
@Controller('location')
export class LocationController {
  constructor(private readonly locationService: LocationService) {}

  @Get('country')
  @UseGuards(LocationRateLimitGuard)
  async getCountry(
    @Req() req: Request,
    @Query('refresh') refresh: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.locationService.detectCountry({
      headers: req.headers,
      remoteAddress: req.socket.remoteAddress,
      refresh: refresh === '1',
    });

    res.setHeader('Cache-Control', `private, max-age=${result.maxAgeSeconds}`);
    return { countryCode: result.countryCode, detected: result.detected };
  }
}
