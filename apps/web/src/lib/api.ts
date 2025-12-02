const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

export interface RegisterData {
    userId: string;
    email: string;
    username: string;
    password: string;
}

export interface LoginData {
    userId: string;
    email: string;
    password: string;
}

export interface AuthResponse {
    message: string;
    token: string; 
    user: {
        id: string; 
        email: string; 
        username: string;
    };
}

export const api = {
    async register(data: RegisterData): Promise<AuthResponse> {
        const response = await fetch(`${API_URL}/api/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify(data),
        });

        if (!response.ok) {
            const error = await response.json(); 
            throw new Error(error.error || "Registration failed");
        }

        return response.json();
    },

    async login (data: LoginData) : Promise<AuthResponse> {
        const response = await fetch(`${API_URL}/api/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify(data),
        });
        
        if (!response.ok) {
            const error = await response.json(); 
            throw new Error(error.error || "Login failed");
        }

        return response.json();
    }
}