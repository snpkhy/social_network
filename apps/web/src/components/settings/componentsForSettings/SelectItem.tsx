'use client'

import { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";

interface SelectOption {
    value: string;
    label: string;
}

interface SelectItemProps {
    label: string;
    description?: string;
    options: SelectOption[];
    defaultValue?: string;
    onChange?: (value: string) => void;
}

export default function SelectItem({ label, description, options, defaultValue, onChange }: SelectItemProps) {
    const [selected, setSelected] = useState(defaultValue || options[0]?.value || '');
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const selectedLabel = options.find(o => o.value === selected)?.label || '';

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSelect = (value: string) => {
        setSelected(value);
        setIsOpen(false);
        onChange?.(value);
    };

    return (
        <div className="flex items-center justify-between py-5 first:pt-0 last:pb-0">
            <div className="pr-4">
                <div className="font-semibold text-gray-900">{label}</div>
                {description && (
                    <div className="text-sm text-gray-500 mt-0.5">{description}</div>
                )}
            </div>
            <div className="relative" ref={dropdownRef}>
                <button
                    type="button"
                    onClick={() => setIsOpen(!isOpen)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 border border-white shadow-sm text-violet-600 font-semibold hover:bg-white transition min-w-[120px] justify-between"
                >
                    {selectedLabel}
                    <ChevronDown size={16} className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                </button>

                {isOpen && (
                    <div className="absolute right-0 top-full mt-2 min-w-[160px] rounded-2xl bg-white/95 backdrop-blur-xl shadow-xl border border-white/50 py-2 z-50">
                        {options.map((option) => (
                            <button
                                key={option.value}
                                type="button"
                                onClick={() => handleSelect(option.value)}
                                className={`w-full text-left px-4 py-2.5 transition-colors ${selected === option.value
                                    ? 'text-violet-600 font-semibold bg-violet-50/50'
                                    : 'text-gray-700 hover:bg-gray-50/80'
                                    }`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
