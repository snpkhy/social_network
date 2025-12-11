export default interface RegisterDto {
    email: string;
    username: string;
    password: string;
}

export interface LoginDto {
    email: string;
    password: string;
}

export interface UserRespose {
    id: string;
    email: string;
    username: string;
}

export interface AuthResponse {
    message: string;
    token: string;
    user: UserRespose;
}