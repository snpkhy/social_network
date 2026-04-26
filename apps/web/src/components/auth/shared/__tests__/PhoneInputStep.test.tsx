import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import PhoneInputStep from '../PhoneInputStep';
import { detectCountryByIP } from '@/lib/phone/detectCountry';

vi.mock('@/lib/phone/detectCountry', () => ({
  detectCountryByIP: vi.fn(),
}));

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

  beforeEach(() => {
    vi.mocked(detectCountryByIP).mockResolvedValue('UA');
  });

  it('renders correctly', () => {
    render(<PhoneInputStep {...defaultProps} />);
    expect(screen.getByText('Test Title')).toBeInTheDocument();
    expect(screen.getByText('Test Subtitle')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /continue/i })).toBeInTheDocument();
    
    const link = screen.getByRole('link', { name: /click here/i });
    expect(link).toHaveAttribute('href', '/somewhere');
    expect(screen.getByText(/footer desc/i)).toBeInTheDocument();
  });

  it('disables continue button when phone is empty', () => {
    render(<PhoneInputStep {...defaultProps} phone="" />);
    const continueBtn = screen.getByRole('button', { name: /continue/i });
    expect(continueBtn).toBeDisabled();
  });

  it('disables continue button when phone is invalid length', () => {
    // +380 code, only 3 local digits instead of 9
    render(<PhoneInputStep {...defaultProps} phone="+380123" />);
    const continueBtn = screen.getByRole('button', { name: /continue/i });
    expect(continueBtn).toBeDisabled();
  });

  it('calls onNext when submitting complete phone', () => {
    const onNextMock = vi.fn();
    // Valid Ukraine phone length (9 digits local)
    render(<PhoneInputStep {...defaultProps} phone="+380123456789" onNext={onNextMock} />);
    const continueBtn = screen.getByRole('button', { name: /continue/i });
    expect(continueBtn).not.toBeDisabled();
    fireEvent.click(continueBtn);
    expect(onNextMock).toHaveBeenCalledTimes(1);
  });

  it('calls onPhoneChange when typing', () => {
    const onPhoneChangeMock = vi.fn();
    render(<PhoneInputStep {...defaultProps} phone="+380" onPhoneChange={onPhoneChangeMock} />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: '098' } });
    // Default country dialCode + typed digits
    expect(onPhoneChangeMock).toHaveBeenCalledWith('+380098');
  });

  it('detects country only once across rerenders', async () => {
    const firstOnPhoneChange = vi.fn();
    const secondOnPhoneChange = vi.fn();

    const { rerender } = render(
      <PhoneInputStep {...defaultProps} phone="" onPhoneChange={firstOnPhoneChange} />,
    );

    await waitFor(() => {
      expect(detectCountryByIP).toHaveBeenCalledTimes(1);
    });

    rerender(
      <PhoneInputStep {...defaultProps} phone="" onPhoneChange={secondOnPhoneChange} />,
    );

    await waitFor(() => {
      expect(detectCountryByIP).toHaveBeenCalledTimes(1);
    });
  });

  it('skips country detection when phone already has a value', () => {
    render(<PhoneInputStep {...defaultProps} phone="+380123" />);
    expect(detectCountryByIP).not.toHaveBeenCalled();
  });
});
