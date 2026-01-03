import axios from 'axios';
import { RegisterDto, LoginDto, AuthResponse } from '@repo/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const $api = axios.create({
    baseURL: API_URL,
    withCredentials: true,
    headers: {
        "Content-Type": "application/json",
    }
});

// Token management
const TOKEN_KEY = 'auth_token';

export const tokenStorage = {
    get: () => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem(TOKEN_KEY);
        }
        return null;
    },
    set: (token: string) => {
        if (typeof window !== 'undefined') {
            localStorage.setItem(TOKEN_KEY, token);
        }
    },
    remove: () => {
        if (typeof window !== 'undefined') {
            localStorage.removeItem(TOKEN_KEY);
        }
    }
};

// Add token to requests
$api.interceptors.request.use((config) => {
    const token = tokenStorage.get();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle 401 errors (unauthorized)
$api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            tokenStorage.remove();
            if (typeof window !== 'undefined') {
                window.location.href = '/auth/login';
            }
        }
        return Promise.reject(error);
    }
);

export const api = {
    async register(data: RegisterDto): Promise<string> {
        try {
            const response = await $api.post<string>('/auth/register', data);
            console.log(response.data);
            return response.data;
        }
        catch (err) {
            throw err;
        }
    },

    async login(data: LoginDto): Promise<AuthResponse> {
        try {
            const response = await $api.post<AuthResponse>('/auth/login', data);
            const { token } = response.data;
            if (token) {
                tokenStorage.set(token);
            }
            console.log(response.data);
            return response.data;
        }
        catch (err) {
            throw err;
        }
    },

    async logout() {
        tokenStorage.remove();
    },

    async getMe() {
        try {
            const response = await $api.get('/users/me');
            return response.data;
        }
        catch (err) {
            throw err;
        }
    }
}