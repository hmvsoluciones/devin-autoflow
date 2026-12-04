import { IsEmail, IsOptional, IsString, Length, MinLength } from 'class-validator';

export class SignupDto {
  @IsString() @Length(2, 120) businessName: string;
  @IsString() @Length(2, 120) name: string;
  @IsEmail() email: string;
  @IsString() @MinLength(8) password: string;
  @IsOptional() @IsString() phone?: string;
}

export class LoginDto {
  @IsEmail() email: string;
  @IsString() password: string;
  @IsOptional() @IsString() business?: string;
}
