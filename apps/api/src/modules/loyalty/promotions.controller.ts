import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { PromotionKind, RewardType, Role } from '@prisma/client';
import { IsBoolean, IsEnum, IsInt, IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { Roles } from '../../common/auth';
import { PrismaService } from '../../common/prisma.service';

class PromotionDto {
  @IsString() @Length(2, 100) name: string;
  @IsOptional() @IsString() description?: string;
  @IsEnum(PromotionKind) kind: PromotionKind;
  @IsNumber() @Min(1) threshold: number;
  @IsEnum(RewardType) rewardType: RewardType;
  @IsOptional() @IsNumber() @Min(0) rewardValue?: number;
  @IsOptional() @IsString() rewardServiceId?: string | null;
  @IsOptional() @IsInt() @Min(1) rewardValidDays?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

class UpdatePromotionDto extends PartialType(PromotionDto) {}

@Controller('promotions')
export class PromotionsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const promos = await this.prisma.db.promotion.findMany({ orderBy: { createdAt: 'asc' } });
    const stats = await this.prisma.db.reward.groupBy({ by: ['promotionId', 'status'], _count: true });
    return promos.map((p) => ({
      ...p,
      issued: stats.filter((s) => s.promotionId === p.id).reduce((a, s) => a + s._count, 0),
      redeemed: stats.find((s) => s.promotionId === p.id && s.status === 'CANJEADO')?._count ?? 0,
    }));
  }

  @Roles(Role.ADMIN)
  @Post()
  create(@Body() dto: PromotionDto) {
    return this.prisma.db.promotion.create({ data: dto as any });
  }

  @Roles(Role.ADMIN)
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePromotionDto) {
    return this.prisma.db.promotion.update({ where: { id }, data: dto });
  }
}
