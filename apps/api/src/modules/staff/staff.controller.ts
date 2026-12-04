import { BadRequestException, Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { IsBoolean, IsEmail, IsEnum, IsInt, IsNumber, IsOptional, IsString, Length, Max, Min, MinLength } from 'class-validator';
import { Roles } from '../../common/auth';
import { PrismaService } from '../../common/prisma.service';
import { tid } from '../../common/tenant-context';

class UserDto {
  @IsString() @Length(2, 120) name: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() @MinLength(8) password?: string;
  @IsEnum(Role) role: Role;
  @IsOptional() @IsString() branchId?: string | null;
  @IsOptional() @IsNumber() @Min(0) @Max(100) commissionPct?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}
class UpdateUserDto extends PartialType(UserDto) {}

class BranchDto {
  @IsString() @Length(2, 120) name: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsInt() @Min(1) @Max(50) bays?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}
class UpdateBranchDto extends PartialType(BranchDto) {}

class SettingsDto {
  @IsOptional() @IsString() @Length(2, 120) name?: string;
  @IsOptional() @IsBoolean() payFirst?: boolean;
  @IsOptional() @IsString() whatsappPhone?: string;
  @IsOptional() @IsString() @Length(10, 1000) readyMessage?: string;
}

const PUBLIC_USER = { id: true, name: true, email: true, role: true, branchId: true, commissionPct: true, active: true, createdAt: true } as const;

@Controller()
export class StaffController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('users/washers')
  async washers() {
    const washers = await this.prisma.db.user.findMany({ where: { role: Role.LAVADOR, active: true }, select: { id: true, name: true, branchId: true }, orderBy: { name: 'asc' } });
    const load = await this.prisma.db.order.groupBy({ by: ['washerId'], where: { status: 'EN_PROCESO' }, _count: true });
    return washers.map((w) => ({ ...w, active: load.find((l) => l.washerId === w.id)?._count ?? 0 }));
  }

  @Roles(Role.ADMIN)
  @Get('users')
  users() {
    return this.prisma.db.user.findMany({ select: PUBLIC_USER, orderBy: [{ role: 'asc' }, { name: 'asc' }] });
  }

  @Roles(Role.ADMIN)
  @Post('users')
  async createUser(@Body() dto: UserDto) {
    if (!dto.password) throw new BadRequestException('La contraseña es obligatoria (mínimo 8 caracteres)');
    const { password, ...data } = dto;
    return this.prisma.db.user.create({
      data: { ...data, email: dto.email.toLowerCase(), passwordHash: await bcrypt.hash(password, 10) } as any,
      select: PUBLIC_USER,
    });
  }

  @Roles(Role.ADMIN)
  @Patch('users/:id')
  async updateUser(@Param('id') id: string, @Body() dto: UpdateUserDto) {
    const { password, ...data } = dto;
    return this.prisma.db.user.update({
      where: { id },
      data: { ...data, ...(data.email ? { email: data.email.toLowerCase() } : {}), ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) },
      select: PUBLIC_USER,
    });
  }

  @Get('branches')
  branches() {
    return this.prisma.db.branch.findMany({ orderBy: { createdAt: 'asc' } });
  }

  @Roles(Role.ADMIN)
  @Post('branches')
  createBranch(@Body() dto: BranchDto) {
    return this.prisma.db.branch.create({ data: dto as any });
  }

  @Roles(Role.ADMIN)
  @Patch('branches/:id')
  updateBranch(@Param('id') id: string, @Body() dto: UpdateBranchDto) {
    return this.prisma.db.branch.update({ where: { id }, data: dto });
  }

  @Get('settings')
  settings() {
    return this.prisma.raw.tenant.findUniqueOrThrow({ where: { id: tid() } });
  }

  @Roles(Role.ADMIN)
  @Patch('settings')
  updateSettings(@Body() dto: SettingsDto) {
    return this.prisma.raw.tenant.update({ where: { id: tid() }, data: dto });
  }
}
