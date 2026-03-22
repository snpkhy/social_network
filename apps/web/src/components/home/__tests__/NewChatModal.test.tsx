import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import NewChatModal from '../NewChatModal';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: {
    searchUser: vi.fn(),
    createDirectChat: vi.fn(),
  },
}));

describe('NewChatModal', () => {
  const mockOnClose = vi.fn();
  const mockOnChatCreated = vi.fn();

  it('renders input and search button', () => {
    render(<NewChatModal onClose={mockOnClose} onChatCreated={mockOnChatCreated} />);
    expect(screen.getByPlaceholderText('Введіть username...')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /знайти/i })).toBeInTheDocument();
  });

  it('searches for user and displays result', async () => {
    (api.searchUser as any).mockResolvedValueOnce({ id: 'user-123', username: 'testuser' });
    render(<NewChatModal onClose={mockOnClose} onChatCreated={mockOnChatCreated} />);
    
    fireEvent.change(screen.getByPlaceholderText('Введіть username...'), { target: { value: 'testuser' } });
    fireEvent.click(screen.getByRole('button', { name: /знайти/i }));
    
    await waitFor(() => {
      expect(api.searchUser).toHaveBeenCalledWith('testuser');
      expect(screen.getByText('testuser')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /написати/i })).toBeInTheDocument();
    });
  });

  it('handles error when user is not found', async () => {
    (api.searchUser as any).mockRejectedValueOnce(new Error('Not found'));
    render(<NewChatModal onClose={mockOnClose} onChatCreated={mockOnChatCreated} />);
    
    fireEvent.change(screen.getByPlaceholderText('Введіть username...'), { target: { value: 'missing' } });
    fireEvent.click(screen.getByRole('button', { name: /знайти/i }));
    
    await waitFor(() => {
      expect(screen.getByText('Користувача не знайдено')).toBeInTheDocument();
    });
  });

  it('creates chat and calls onChatCreated', async () => {
    (api.searchUser as any).mockResolvedValueOnce({ id: 'user-123', username: 'testuser' });
    const newChatData = { id: 1, members: [] };
    (api.createDirectChat as any).mockResolvedValueOnce(newChatData);

    render(<NewChatModal onClose={mockOnClose} onChatCreated={mockOnChatCreated} />);
    
    fireEvent.change(screen.getByPlaceholderText('Введіть username...'), { target: { value: 'testuser' } });
    fireEvent.click(screen.getByRole('button', { name: /знайти/i }));
    
    await waitFor(() => {
      expect(screen.getByText('testuser')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /написати/i }));

    await waitFor(() => {
      expect(api.createDirectChat).toHaveBeenCalledWith('user-123');
      expect(mockOnChatCreated).toHaveBeenCalledWith(newChatData);
      expect(mockOnClose).toHaveBeenCalled();
    });
  });
});
