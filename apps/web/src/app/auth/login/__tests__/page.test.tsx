import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import LoginPage from '../page';
import { api } from '@/lib/api';

vi.mock('@/lib/api', () => ({
  api: {
    login: vi.fn(),
  },
}));

const mockAssign = vi.fn();
Object.defineProperty(window, 'location', {
  value: { assign: mockAssign, href: '' },
  writable: true,
});

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders phone step initially', () => {
    render(<LoginPage />);
    expect(screen.getByText('Welcome back')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number')).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument();
  });

  it('goes to password step when valid phone is entered and continued', () => {
    render(<LoginPage />);

    const phoneInput = screen.getByLabelText('Phone number');
    fireEvent.change(phoneInput, { target: { value: '0987654321' } });

    const continueButton = screen.getByRole('button', { name: /continue/i });
    fireEvent.click(continueButton);

    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(screen.getByText('for')).toBeInTheDocument();
    expect(screen.getByText('0987654321')).toBeInTheDocument();
    expect(screen.getByText('Step 2 of 2')).toBeInTheDocument();
  });

  it('does not advance if phone is invalid', () => {
    render(<LoginPage />);

    const phoneInput = screen.getByLabelText('Phone number');
    fireEvent.change(phoneInput, { target: { value: '123' } }); // invalid

    const continueButton = screen.getByRole('button', { name: /continue/i });
    fireEvent.click(continueButton);

    expect(screen.getByText('Please enter a valid phone number')).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 2')).toBeInTheDocument();
  });

  it('submits login correctly on step 2', async () => {
    (api.login as any).mockResolvedValueOnce({ user: { id: 1 } });
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '0987654321' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(api.login).toHaveBeenCalledWith({
        phone: '0987654321',
        password: 'password123',
      });
    });

    expect(screen.getByRole('button', { name: /signing in/i })).toBeInTheDocument();
  });

  it('displays error from api on login failure', async () => {
    (api.login as any).mockRejectedValueOnce({
      response: { data: { message: 'Invalid credentials' } },
    });
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '0987654321' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
    });
  });

  it('goes back to step 1 when back button is clicked in step 2', () => {
    render(<LoginPage />);

    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '0987654321' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    const backButton = screen.getByRole('button', { name: /back/i });
    fireEvent.click(backButton);

    expect(screen.getByText('Welcome back')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number')).toHaveValue('0987654321');
  });
});
