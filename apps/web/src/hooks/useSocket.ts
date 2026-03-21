'use client';

import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

let socketInstance: Socket | null = null;

export function useSocket() {
    if (typeof window !== 'undefined' && !socketInstance) {
        socketInstance = io(SOCKET_URL, {
            withCredentials: true,
            transports: ['websocket'],
        });
    }

    const socketRef = useRef<Socket | null>(socketInstance);

    useEffect(() => {
        socketRef.current = socketInstance;
    }, []);

    return socketRef;
}
