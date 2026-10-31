import { Module } from '@nestjs/common';
import { LocationController } from './location.controller';
import { LocationService } from './location.service';
import { LocationRateLimitGuard } from './location-rate-limit.guard';

@Module({
  controllers: [LocationController],
  providers: [LocationService, LocationRateLimitGuard],
})
export class LocationModule {}
