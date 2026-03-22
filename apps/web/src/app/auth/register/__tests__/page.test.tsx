import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import RegisterPage from '../page';
import { api } from '@/lib/api';

// Mock the API lib
vi.mock('@/lib/api', () => ({
  api: {
    register: vi.fn(),
  },
}));

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders phone step initially', () => {
    render(<RegisterPage />);
    expect(screen.getByText('Registration')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number')).toBeInTheDocument();
  });

  it('completes the full registration flow', async () => {
    (api.register as any).mockResolvedValueOnce({ user: { id: 1 } });
    render(<RegisterPage />);

    const phoneInput = screen.getByLabelText('Phone number');
    fireEvent.change(phoneInput, { target: { value: '0987654321' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByText('Verify your phone')).toBeInTheDocument();
    const otpInputs = screen.getAllByRole('textbox');
    expect(otpInputs).toHaveLength(6);
    fireEvent.change(otpInputs[0], { target: { value: '1' } });
    fireEvent.change(otpInputs[1], { target: { value: '2' } });
    fireEvent.change(otpInputs[2], { target: { value: '3' } });
    fireEvent.change(otpInputs[3], { target: { value: '4' } });
    fireEvent.change(otpInputs[4], { target: { value: '5' } });
    fireEvent.change(otpInputs[5], { target: { value: '6' } });
    fireEvent.click(screen.getByRole('button', { name: /verify/i }));

    expect(screen.getByText('Create password')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Password123' } });
    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'Password123' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(api.register).toHaveBeenCalledWith({
        phone: '0987654321',
        password: 'Password123',
        username: 'user_87654321'
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Welcome aboard!')).toBeInTheDocument();
    });
  });

  it('displays API error on registration failure', async () => {
    (api.register as any).mockRejectedValueOnce({
      response: { data: { message: 'Phone number already exists' } },
    });
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '0987654321' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    const otpInputs = screen.getAllByRole('textbox');
    for (let i = 0; i < 6; i++) {
      fireEvent.change(otpInputs[i], { target: { value: '1' } });
    }
    fireEvent.click(screen.getByRole('button', { name: /verify/i }));

    fireEvent.change(screen.getByPlaceholderText('Enter your password'), { target: { value: 'Password123' } });
    fireEvent.change(screen.getByPlaceholderText('Confirm your password'), { target: { value: 'Password123' } });

    const form = screen.getByRole('button', { name: /create account/i }).closest('form') as HTMLFormElement;
    fireEvent.submit(form);

    await waitFor(() => {
      expect(screen.getByText('Phone number already exists')).toBeInTheDocument();
    });
  });

  it('can navigate backward using back button', () => {
    render(<RegisterPage />);

    fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '0987654321' } });
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));

    expect(screen.getByText('Verify your phone')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /back/i }));

    expect(screen.getByText('Registration')).toBeInTheDocument();
  });
});
