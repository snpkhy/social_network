import { IsIP, IsOptional, IsPhoneNumber, IsString, MinLength } from 'class-validator';

export class RegisterDto {
    @IsPhoneNumber()
    phone!: string;

    @IsString()
    username!: string;

    @IsString()
    @MinLength(6)
    password!: string;
}

export class LoginDto {
    @IsPhoneNumber()
    phone!: string;

    @IsString()
    @MinLength(6)
    password!: string;
}

export class UserRespose {
    id!: string;
    phone!: string;
    username!: string;
    createdAt!: string;
    updatedAt!: string;
}

export class AuthResponse {
    message!: string;
    accessToken!: string;
    refreshToken!: string;
    user!: UserRespose;
}

export class RefreshTokenDto {
    @IsString()
    refreshToken!: string;
}

export class ResetRateLimitDto {
    @IsOptional()
    @IsIP()
    ip?: string;
}