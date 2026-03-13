'use client'

import { useState } from "react";

interface ToggleItemProps {
    label: string;
    description?: string;
    defaultValue?: boolean;
    onChange?: (value: boolean) => void;
}

export default function ToggleItem({ label, description, defaultValue = false, onChange }: ToggleItemProps) {
    const [enabled, setEnabled] = useState(defaultValue);

    const handleToggle = () => {
        const newValue = !enabled;
        setEnabled(newValue);
        onChange?.(newValue);
    };

    return (
        <div className="flex items-center justify-between py-5 first:pt-0 last:pb-0">
            <div className="pr-4">
                <div className="font-semibold text-gray-900">{label}</div>
                {description && (
                    <div className="text-sm text-gray-500 mt-0.5">{description}</div>
                )}
            </div>
            <button
                type="button"
                onClick={handleToggle}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${enabled
                    ? 'bg-gradient-to-r from-violet-400 to-rose-400'
                    : 'bg-gray-300'
                    }`}
            >
                <span
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${enabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                />
            </button>
        </div>
    );
}
