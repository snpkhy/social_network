import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import HeaderForSettings from '../HeaderForSettings';
import { useSettingsChrome } from '@/components/settings/SettingsChromeContext';
import { useAuth } from '@/hooks/useAuth';

vi.mock('@/components/settings/SettingsChromeContext', () => ({
  useSettingsChrome: vi.fn(),
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

describe('HeaderForSettings', () => {
  it('renders simple header without back button', () => {
    (useAuth as any).mockReturnValue({ user: { username: 'Vlad' } });
    (useSettingsChrome as any).mockReturnValue({ mobileSectionTitle: null, onMobileBack: undefined });
    
    render(<HeaderForSettings />);
    
    expect(screen.getByText('Налаштування')).toBeInTheDocument();
    expect(screen.queryByLabelText('Назад до меню')).not.toBeInTheDocument();
  });

  it('renders custom title and mobile back button', () => {
    (useAuth as any).mockReturnValue({ user: { username: 'Vlad' } });
    const mockOnMobileBack = vi.fn();
    (useSettingsChrome as any).mockReturnValue({ 
      mobileSectionTitle: 'Профіль', 
      onMobileBack: mockOnMobileBack 
    });
    
    render(<HeaderForSettings />);
    
    expect(screen.getByText('Профіль')).toBeInTheDocument();
    
    const backBtn = screen.getByLabelText('Назад до меню');
    expect(backBtn).toBeInTheDocument();
    
    fireEvent.click(backBtn);
    expect(mockOnMobileBack).toHaveBeenCalled();
  });

  it('handles user avatar initials correctly', () => {
    (useAuth as any).mockReturnValue({ user: { username: 'Ivan' } });
    (useSettingsChrome as any).mockReturnValue({});
    
    render(<HeaderForSettings />);
    expect(screen.getByText('IV')).toBeInTheDocument(); 
  });
});
