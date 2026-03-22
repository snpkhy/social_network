import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import Profile from '../Profile';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

vi.mock('@/lib/api', () => ({
  api: {
    updateMe: vi.fn(),
    uploadAvatar: vi.fn(),
  },
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/components/settings/componentsForSettings/SettingsContentLayout', () => ({
  default: ({ children }: any) => <div data-testid="settings-layout">{children}</div>
}));

vi.mock('@/components/settings/componentsForSettings/HeaderForSettings', () => ({
  default: () => <div data-testid="header">Header</div>
}));

describe('Profile Settings', () => {
  const mockRefresh = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (useAuth as any).mockReturnValue({
      user: { id: '1', username: 'TestUser', phone: '12345', bio: 'Hello' },
      loading: false,
      refresh: mockRefresh,
    });

    // Polyfill URL.createObjectURL for jsdom
    global.URL.createObjectURL = vi.fn(() => 'blob:test');
    global.URL.revokeObjectURL = vi.fn();
  });

  it('renders user details in form', () => {
    render(<Profile />);
    expect(screen.getByDisplayValue('TestUser')).toBeInTheDocument();
    expect(screen.getByDisplayValue('12345')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Hello')).toBeInTheDocument();
  });

  it('shows save buttons when edited', () => {
    render(<Profile />);

    const input = screen.getByDisplayValue('TestUser');
    fireEvent.change(input, { target: { value: 'NewName' } });

    expect(screen.getByRole('button', { name: /зберегти зміни/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /скасувати/i })).toBeInTheDocument();
  });

  it('calls api.updateMe when saving details', async () => {
    (api.updateMe as any).mockResolvedValueOnce({});
    render(<Profile />);

    const input = screen.getByDisplayValue('TestUser');
    fireEvent.change(input, { target: { value: 'NewName' } });

    fireEvent.click(screen.getByRole('button', { name: /зберегти зміни/i }));

    await waitFor(() => {
      expect(api.updateMe).toHaveBeenCalledWith({
        username: 'NewName',
        phone: '12345',
        bio: 'Hello'
      });
      expect(mockRefresh).toHaveBeenCalled();
      expect(screen.getByText('Зміни збережено')).toBeInTheDocument();
    });
  });
});
