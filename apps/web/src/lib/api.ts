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
    async register(data: RegisterDto): Promise<AuthResponse> {
        const response = await $api.post<AuthResponse>('/register', data);
        console.log(response.data);
        return response.data;
    },

    async login(data: LoginDto): Promise<AuthResponse> {
        const response = await $api.post<AuthResponse>('/login', data);
        return response.data;
    }
}