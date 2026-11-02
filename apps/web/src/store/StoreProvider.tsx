'use client'

import { useState } from 'react';
import { Provider } from 'react-redux';
import { makeStore } from '@repo/client-core';

export default function StoreProvider({ children }: { children: React.ReactNode }) {
    // Один store на вкладку; на сервері — свій на кожен запит, а не спільний модульний.
    const [store] = useState(makeStore);
    return <Provider store={store}>{children}</Provider>;
}
