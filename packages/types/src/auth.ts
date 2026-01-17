import { IsEmail, IsString, MinLength } from 'class-validator';

export class RegisterDto {
    @IsEmail()
    email!: string;

    @IsString()
    username!: string;

    @IsString()
    @MinLength(6)
    password!: string;
}

export class LoginDto {
    @IsEmail()
    phone!: string;

    @IsString()
    @MinLength(6)
    password!: string;
}

export class UserRespose {
    id!: string;
    email!: string;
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