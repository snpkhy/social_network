import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import PhoneInputStep from '../PhoneInputStep';

describe('Shared PhoneInputStep', () => {
  const defaultProps = {
    phone: '',
    onPhoneChange: vi.fn(),
    onNext: vi.fn(),
    title: 'Test Title',
    subtitle: 'Test Subtitle',
    footerText: 'Footer desc',
    footerLinkText: 'Click here',
    footerLinkHref: '/somewhere'
  };

  it('renders correctly', () => {
    render(<PhoneInputStep {...defaultProps} />);
    expect(screen.getByText('Test Title')).toBeInTheDocument();
    expect(screen.getByText('Test Subtitle')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue/i })).toBeInTheDocument();
    
    const link = screen.getByRole('link', { name: /click here/i });
    expect(link).toHaveAttribute('href', '/somewhere');
    expect(screen.getByText(/footer desc/i)).toBeInTheDocument();
  });

  it('shows error when submitting empty phone', () => {
    render(<PhoneInputStep {...defaultProps} phone="" />);
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText('Phone number is required')).toBeInTheDocument();
  });

  it('shows error when submitting invalid phone', () => {
    render(<PhoneInputStep {...defaultProps} phone="123" />);
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText('Please enter a valid phone number')).toBeInTheDocument();
  });

  it('calls onNext when submitting valid phone', () => {
    const onNextMock = vi.fn();
    render(<PhoneInputStep {...defaultProps} phone="1234567890" onNext={onNextMock} />);
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(onNextMock).toHaveBeenCalledTimes(1);
  });

  it('calls onPhoneChange when typing', () => {
    const onPhoneChangeMock = vi.fn();
    render(<PhoneInputStep {...defaultProps} onPhoneChange={onPhoneChangeMock} />);
    const input = screen.getByLabelText('Phone number');
    fireEvent.change(input, { target: { value: '098' } });
    expect(onPhoneChangeMock).toHaveBeenCalledWith('098');
  });
});
