import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ButtomNavbar from '../BottomNavbar';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

vi.mock('@/lib/api', () => ({
  api: { getUnreadMessagesCount: vi.fn() },
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: vi.fn(() => '/home')
}));

describe('BottomNavbar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (useAuth as any).mockReturnValue({
      user: { id: '1', username: 'Test', avatarUrl: '' }
    });
  });

  it('fetches unread total on mount', async () => {
    (api.getUnreadMessagesCount as any).mockResolvedValueOnce(5);
    render(<ButtomNavbar activeTab="chats" />);
    
    await waitFor(() => {
      expect(api.getUnreadMessagesCount).toHaveBeenCalled();
      expect(screen.getByText('5')).toBeInTheDocument();
    });
  });

  it('shows 99+ for more than 99 messages', async () => {
    (api.getUnreadMessagesCount as any).mockResolvedValueOnce(150);
    render(<ButtomNavbar activeTab="chats" />);
    
    await waitFor(() => {
      expect(screen.getByText('99+')).toBeInTheDocument();
    });
  });
});
