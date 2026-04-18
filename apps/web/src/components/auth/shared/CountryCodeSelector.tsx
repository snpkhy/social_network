'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { COUNTRIES, DEFAULT_COUNTRY_CODE, type CountryInfo } from '@/lib/phone/countries';

interface CountryCodeSelectorProps {
  selected: CountryInfo;
  onSelect: (country: CountryInfo) => void;
}

export default function CountryCodeSelector({ selected, onSelect }: CountryCodeSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
        setSearch('');
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen]);

  // Focus search on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => searchRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const filtered = search
    ? COUNTRIES.filter(
        (c) =>
          c.name.toLowerCase().includes(search.toLowerCase()) ||
          c.dialCode.includes(search) ||
          c.code.toLowerCase().includes(search.toLowerCase()),
      )
    : COUNTRIES;

  const handleSelect = useCallback(
    (country: CountryInfo) => {
      onSelect(country);
      setIsOpen(false);
      setSearch('');
    },
    [onSelect],
  );

  return (
    <div ref={dropdownRef} className="relative">
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex items-center gap-1.5 px-3 py-3 bg-white/40 backdrop-blur-md border border-white/50 rounded-lg hover:bg-white/60 transition-all cursor-pointer select-none"
      >
        <span className="text-lg leading-none">{selected.flag}</span>
        <span className="text-gray-700 font-medium text-sm">{selected.dialCode}</span>
        <ChevronDown
          size={14}
          className={`text-gray-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-2 w-72 max-h-72 bg-white/95 backdrop-blur-xl rounded-xl shadow-2xl border border-white/50 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Search */}
          <div className="p-2 border-b border-gray-100">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Пошук країни..."
                className="w-full pl-8 pr-3 py-2 text-sm bg-gray-50 rounded-lg border-none outline-none focus:ring-2 focus:ring-purple-500/50 text-gray-800 placeholder:text-gray-400"
              />
            </div>
          </div>

          {/* List */}
          <div className="overflow-y-auto max-h-56">
            {filtered.length === 0 ? (
              <p className="text-center text-sm text-gray-400 py-4">Не знайдено</p>
            ) : (
              filtered.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => handleSelect(country)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-purple-50 transition-colors cursor-pointer ${
                    selected.code === country.code ? 'bg-purple-50/70' : ''
                  }`}
                >
                  <span className="text-lg leading-none">{country.flag}</span>
                  <span className="flex-1 text-sm text-gray-800 truncate">{country.name}</span>
                  <span className="text-xs text-gray-500 font-mono">{country.dialCode}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
