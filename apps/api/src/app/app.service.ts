import { Injectable } from '@nestjs/common';
import type { HealthResponse } from '@org/shared-types';

@Injectable()
export class AppService {
  getHealth(): HealthResponse {
    return { status: 'ok' };
  }
}
