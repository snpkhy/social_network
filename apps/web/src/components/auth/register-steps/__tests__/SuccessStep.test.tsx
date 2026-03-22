import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import SuccessStep from '../SuccessStep';
import { useRouter } from 'next/navigation';

vi.mock('next/navigation', () => ({
  useRouter: vi.fn(),
}));

describe('Register SuccessStep', () => {
  const mockPush = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (useRouter as unknown as ReturnType<typeof vi.fn>).mockReturnValue({
      push: mockPush,
    });
  });

  it('renders correctly with default message', () => {
    render(<SuccessStep />);
    expect(screen.getByText('Welcome aboard!')).toBeInTheDocument();
    expect(screen.getByText('Your account has been created and you are now logged in.')).toBeInTheDocument();
  });

  it('renders custom message and phone number if provided', () => {
    render(<SuccessStep message="Custom success!" phoneNumber="0987654321" />);
    expect(screen.getByText('Welcome aboard!')).toBeInTheDocument();
    expect(screen.getByText('Custom success!')).toBeInTheDocument();
    expect(screen.getByText('0987654321')).toBeInTheDocument();
  });

  it('navigates to /home when Go to Feed button is clicked', () => {
    render(<SuccessStep />);
    fireEvent.click(screen.getByRole('button', { name: /go to feed/i }));
    expect(mockPush).toHaveBeenCalledWith('/home');
  });

  it('auto-redirects to /home after 5 seconds', async () => {
    vi.useFakeTimers();
    render(<SuccessStep />);

    vi.advanceTimersByTime(5000);

    expect(mockPush).toHaveBeenCalledWith('/home');
    vi.useRealTimers();
  });
});
