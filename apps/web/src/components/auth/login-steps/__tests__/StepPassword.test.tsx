import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import StepPassword from '../StepPassword';

describe('Login StepPassword', () => {
  it('renders correctly with phone number', () => {
    render(
      <StepPassword
        password=""
        phone="0987654321"
        onPasswordChange={vi.fn()}
        onSubmit={vi.fn()}
        onBack={vi.fn()}
      />
    );
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(screen.getByText('0987654321')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('disables submit button when password is empty', () => {
    render(
      <StepPassword
        password=""
        phone="0987654321"
        onPasswordChange={vi.fn()}
        onSubmit={vi.fn()}
        onBack={vi.fn()}
      />
    );
    const btn = screen.getByRole('button', { name: /sign in/i });
    expect(btn).toBeDisabled();
  });

  it('disables submit button when password is short', () => {
    render(
      <StepPassword
        password="123"
        phone="0987654321"
        onPasswordChange={vi.fn()}
        onSubmit={vi.fn()}
        onBack={vi.fn()}
      />
    );
    const btn = screen.getByRole('button', { name: /sign in/i });
    expect(btn).toBeDisabled();
  });

  it('calls onSubmit with valid password', () => {
    const onSubmitMock = vi.fn();
    render(
      <StepPassword
        password="password123"
        phone="0987654321"
        onPasswordChange={vi.fn()}
        onSubmit={onSubmitMock}
        onBack={vi.fn()}
      />
    );
    fireEvent.submit(screen.getByRole('button', { name: /sign in/i }).closest('form') as HTMLFormElement);
    expect(onSubmitMock).toHaveBeenCalledTimes(1);
  });

  it('calls onBack when back button is clicked', () => {
    const onBackMock = vi.fn();
    render(
      <StepPassword
        password=""
        phone="0987654321"
        onPasswordChange={vi.fn()}
        onSubmit={vi.fn()}
        onBack={onBackMock}
      />
    );
    fireEvent.click(screen.getByText('Change number'));
    expect(onBackMock).toHaveBeenCalledTimes(1);
  });
});
