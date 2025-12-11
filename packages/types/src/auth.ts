export class RegisterDto {
    email!: string;
    username!: string;
    password!: string;
}

export class LoginDto {
    email: string;
    password: string;
}

export class UserRespose {
    id: string;
    email: string;
    username: string;
}

export class AuthResponse {
    message: string;
    token: string;
    user: UserRespose;
}