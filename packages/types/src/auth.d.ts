export declare class RegisterDto {
    email: string;
    username: string;
    password: string;
}

export declare class LoginDto {
    email: string;
    password: string;
}

export declare class UserRespose {
    id: string;
    email: string;
    username: string;
}

export declare class AuthResponse {
    message: string;
    token: string;
    user: UserRespose;
}
