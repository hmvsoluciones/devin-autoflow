import { Type } from 'class-transformer';
import {
  ArrayMinSize, IsArray, IsEnum, IsInt, IsNumber, IsOptional, IsString, Length, Matches, Max, Min, ValidateNested,
} from 'class-validator';
import { PaymentMethod } from '@prisma/client';

class CustomerInput {
  @IsString() @Matches(/^[\d\s()+-]{10,20}$/, { message: 'Teléfono inválido (10 dígitos)' }) phone: string;
  @IsString() @Length(2, 120) name: string;
  @IsOptional() @IsString() email?: string;
}

class VehicleInput {
  @IsString() @Length(3, 15) plate: string;
  @IsString() vehicleTypeId: string;
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsString() model?: string;
  @IsOptional() @IsString() color?: string;
}

export class CreateOrderDto {
  @ValidateNested() @Type(() => CustomerInput) customer: CustomerInput;
  @ValidateNested() @Type(() => VehicleInput) vehicle: VehicleInput;
  @IsArray() @ArrayMinSize(1, { message: 'Selecciona al menos un servicio' }) @IsString({ each: true }) serviceIds: string[];
  @IsOptional() @IsString() branchId?: string;
  @IsOptional() @IsString() @Length(0, 255) notes?: string;
}

class PaymentLine {
  @IsEnum(PaymentMethod) method: PaymentMethod;
  @IsNumber() @Min(0) amount: number;
  @IsOptional() @IsNumber() @Min(0) tendered?: number;
  @IsOptional() @IsString() reference?: string;
}

export class PayOrderDto {
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => PaymentLine) payments: PaymentLine[];
  @IsOptional() @IsString() rewardCode?: string;
}

export class QuoteDto {
  @IsOptional() @IsString() rewardCode?: string;
}

export class AssignDto {
  @IsString() washerId: string;
  @IsOptional() @IsInt() @Min(1) @Max(50) bay?: number;
}

export class CancelDto {
  @IsString() @Length(3, 200) reason: string;
}

export class RatingDto {
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsOptional() @IsString() @Length(0, 255) feedback?: string;
}
