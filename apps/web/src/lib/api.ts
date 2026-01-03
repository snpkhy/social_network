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
            console.log(response.data);
            return response.data;
        }
        catch (err) {
            throw err;
        }
    }
}