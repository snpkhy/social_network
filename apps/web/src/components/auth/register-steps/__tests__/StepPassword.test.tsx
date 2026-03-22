import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import StepPassword from '../StepPassword';

describe('Register StepPassword', () => {
  it('renders correctly', () => {
    render(
      <StepPassword
        password=""
        setPassword={vi.fn()}
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );
    expect(screen.getByText('Create password')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByLabelText('Confirm password')).toBeInTheDocument();
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
  });

  it('shows error when passwords do not match', () => {
    render(
      <StepPassword
        password="ValidPassword1!"
        setPassword={vi.fn()}
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );
    const confirmInput = screen.getByLabelText('Confirm password');
    fireEvent.change(confirmInput, { target: { value: 'DifferentPassword1!' } });

    const submitBtn = screen.getByRole('button', { name: /create account/i });
    expect(submitBtn).toBeDisabled();

    fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form') as HTMLFormElement);
    expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
  });

  it('shows error when password doesnt meet requirements on submit', () => {
    render(
      <StepPassword
        password="weak"
        setPassword={vi.fn()}
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'weak' } });

    fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form') as HTMLFormElement);
    expect(screen.getByText('Password does not meet all requirements')).toBeInTheDocument();
  });

  it('calls onNext when requirements are met and passwords match', () => {
    const onNextMock = vi.fn();
    render(
      <StepPassword
        password="ValidPassword1"
        setPassword={vi.fn()}
        onNext={onNextMock}
        onBack={vi.fn()}
      />
    );

    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'ValidPassword1' } });

    fireEvent.submit(screen.getByRole('button', { name: /create account/i }).closest('form') as HTMLFormElement);
    expect(onNextMock).toHaveBeenCalledTimes(1);
  });

  it('disables submit button and shows Creating Account when isSubmitting is true', () => {
    render(
      <StepPassword
        password="ValidPassword1"
        setPassword={vi.fn()}
        onNext={vi.fn()}
        onBack={vi.fn()}
        isSubmitting={true}
      />
    );

    fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'ValidPassword1' } });
    const submitBtn = screen.getByRole('button', { name: /creating account/i });
    expect(submitBtn).toBeDisabled();
  });

  it('calls onBack when back button is clicked', () => {
    const onBackMock = vi.fn();
    render(
      <StepPassword
        password=""
        setPassword={vi.fn()}
        onNext={vi.fn()}
        onBack={onBackMock}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(onBackMock).toHaveBeenCalledTimes(1);
  });
});
