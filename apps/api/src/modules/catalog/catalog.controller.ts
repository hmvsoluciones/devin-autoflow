import { Body, Controller, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsBoolean, IsInt, IsNumber, IsOptional, IsString, Length, Min, ValidateNested } from 'class-validator';
import { PartialType } from '@nestjs/mapped-types';
import { Roles } from '../../common/auth';
import { PrismaService } from '../../common/prisma.service';

class VehicleTypeDto {
  @IsString() @Length(2, 60) name: string;
  @IsOptional() @IsString() icon?: string;
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

class ServiceDto {
  @IsString() @Length(2, 80) name: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsInt() @Min(5) durationMin?: number;
  @IsOptional() @IsInt() sortOrder?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

class UpdateVehicleTypeDto extends PartialType(VehicleTypeDto) {}
class UpdateServiceDto extends PartialType(ServiceDto) {}

class PriceDto {
  @IsString() serviceId: string;
  @IsString() vehicleTypeId: string;
  @IsOptional() @IsNumber() @Min(0) price: number | null;
}

class PricesDto {
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => PriceDto) prices: PriceDto[];
}

@Controller('catalog')
export class CatalogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async get() {
    const [vehicleTypes, services, prices] = await Promise.all([
      this.prisma.db.vehicleType.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.db.service.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.db.servicePrice.findMany(),
    ]);
    return { vehicleTypes, services, prices };
  }

  @Roles(Role.ADMIN)
  @Post('vehicle-types')
  createVehicleType(@Body() dto: VehicleTypeDto) {
    return this.prisma.db.vehicleType.create({ data: dto as any });
  }

  @Roles(Role.ADMIN)
  @Patch('vehicle-types/:id')
  updateVehicleType(@Param('id') id: string, @Body() dto: UpdateVehicleTypeDto) {
    return this.prisma.db.vehicleType.update({ where: { id }, data: dto });
  }

  @Roles(Role.ADMIN)
  @Post('services')
  createService(@Body() dto: ServiceDto) {
    return this.prisma.db.service.create({ data: dto as any });
  }

  @Roles(Role.ADMIN)
  @Patch('services/:id')
  updateService(@Param('id') id: string, @Body() dto: UpdateServiceDto) {
    return this.prisma.db.service.update({ where: { id }, data: dto });
  }

  /** Guarda la matriz de precios servicio × tipo de unidad. Precio vacío = servicio no disponible para esa unidad. */
  @Roles(Role.ADMIN)
  @Put('prices')
  async savePrices(@Body() dto: PricesDto) {
    await this.prisma.db.$transaction(async (tx) => {
      for (const p of dto.prices) {
        const where = { serviceId_vehicleTypeId: { serviceId: p.serviceId, vehicleTypeId: p.vehicleTypeId } };
        if (p.price === null || p.price === undefined) {
          await tx.servicePrice.deleteMany({ where: { serviceId: p.serviceId, vehicleTypeId: p.vehicleTypeId } });
        } else {
          await tx.servicePrice.upsert({
            where,
            create: { serviceId: p.serviceId, vehicleTypeId: p.vehicleTypeId, price: p.price } as any,
            update: { price: p.price },
          });
        }
      }
    });
    return this.prisma.db.servicePrice.findMany();
  }
}
