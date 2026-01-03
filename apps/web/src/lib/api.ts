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
const ACCESS_TOKEN_KEY = 'auth_token';
const REFRESH_TOKEN_KEY = 'refresh_token';

export const tokenStorage = {
    getAccessToken: () => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem(ACCESS_TOKEN_KEY);
        }
        return null;
    },
    setAccessToken: (token: string) => {
        if (typeof window !== 'undefined') {
            localStorage.setItem(ACCESS_TOKEN_KEY, token);
        }
    },
    getRefreshToken: () => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem(REFRESH_TOKEN_KEY);
        }
        return null;
    },
    setRefreshToken: (token: string) => {
        if (typeof window !== 'undefined') {
            localStorage.setItem(REFRESH_TOKEN_KEY, token);
        }
    },
    setTokens: (accessToken: string, refreshToken: string) => {
        if (typeof window !== 'undefined') {
            localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
            localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
            // Also set in cookies for middleware
            document.cookie = `auth_token=${accessToken}; path=/; max-age=${15 * 60}; SameSite=Lax`;
            document.cookie = `refresh_token=${refreshToken}; path=/; max-age=${7 * 24 * 60 * 60}; SameSite=Lax`;
        }
    },
    remove: () => {
        if (typeof window !== 'undefined') {
            localStorage.removeItem(ACCESS_TOKEN_KEY);
            localStorage.removeItem(REFRESH_TOKEN_KEY);
            // Remove cookies
            document.cookie = 'auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
            document.cookie = 'refresh_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
        }
    }
};

let isRefreshing = false;
let failedQueue: Array<{ resolve: (value?: any) => void; reject: (reason?: any) => void }> = [];

const processQueue = (error: any, token: string | null = null) => {
    failedQueue.forEach(prom => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve(token);
        }
    });
    failedQueue = [];
};

// Add token to requests
$api.interceptors.request.use((config) => {
    const token = tokenStorage.getAccessToken();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle 401 errors and refresh token
$api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;

        if (error.response?.status === 401 && !originalRequest._retry) {
            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                }).then(token => {
                    originalRequest.headers.Authorization = `Bearer ${token}`;
                    return $api(originalRequest);
                }).catch(err => {
                    return Promise.reject(err);
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            const refreshToken = tokenStorage.getRefreshToken();
            if (!refreshToken) {
                tokenStorage.remove();
                if (typeof window !== 'undefined') {
                    window.location.href = '/auth/login';
                }
                processQueue(error, null);
                return Promise.reject(error);
            }

            try {
                const response = await axios.post(`${API_URL}/auth/refresh`, {
                    refreshToken
                });

                const { accessToken, refreshToken: newRefreshToken } = response.data;
                tokenStorage.setTokens(accessToken, newRefreshToken);

                originalRequest.headers.Authorization = `Bearer ${accessToken}`;
                processQueue(null, accessToken);
                return $api(originalRequest);
            } catch (refreshError) {
                processQueue(refreshError, null);
                tokenStorage.remove();
                if (typeof window !== 'undefined') {
                    window.location.href = '/auth/login';
                }
                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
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
            const { accessToken, refreshToken } = response.data;
            if (accessToken && refreshToken) {
                tokenStorage.setTokens(accessToken, refreshToken);
            }
            console.log(response.data);
            return response.data;
        }
        catch (err) {
            throw err;
        }
    },

    async refresh(refreshToken: string) {
        try {
            const response = await $api.post<{ accessToken: string; refreshToken: string }>('/auth/refresh', {
                refreshToken
            });
            if (response.data.accessToken && response.data.refreshToken) {
                tokenStorage.setTokens(response.data.accessToken, response.data.refreshToken);
            }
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