'use client';

import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

let socketInstance: Socket | null = null;

function getSocket() {
    if (typeof window !== 'undefined' && !socketInstance) {
        socketInstance = io(SOCKET_URL, {
            withCredentials: true,
            transports: ['websocket'],
            autoConnect: false,
        });
    }
    return socketInstance;
}

export function useSocket() {
    const socketRef = useRef<Socket | null>(null);

    useEffect(() => {
        socketRef.current = getSocket();
    }, []);

    return socketRef;
}
