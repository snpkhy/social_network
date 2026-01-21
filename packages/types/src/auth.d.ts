export declare class RegisterDto {
    phone: string;
    username: string;
    password: string;
}

export declare class LoginDto {
    phone: string;
    password: string;
}

export declare class UserRespose {
    id: string;
    phone: string;
    username: string;
}

export declare class AuthResponse {
    message: string;
    token: string;
    user: UserRespose;
}
