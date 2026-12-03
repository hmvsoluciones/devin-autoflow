import { Controller, Get } from '@nestjs/common';
import { Public } from './auth';
import { PrismaService } from './prisma.service';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async health() {
    await this.prisma.raw.$queryRaw`SELECT 1`;
    return { ok: true, time: new Date() };
  }
}
