import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import StepVerification from '../StepVerification';

describe('Register StepVerification', () => {
  it('renders correctly with phone number', () => {
    render(
      <StepVerification
        phoneNumber="0987654321"
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );
    expect(screen.getByText('Verify your phone')).toBeInTheDocument();
    expect(screen.getByText(/0987654321/i)).toBeInTheDocument();
    expect(screen.getAllByRole('textbox')).toHaveLength(6);
    expect(screen.getByRole('button', { name: /verify/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
  });

  it('shows error when submitting incomplete code', () => {
    render(
      <StepVerification
        phoneNumber="0987654321"
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );
    const inputs = screen.getAllByRole('textbox');
    fireEvent.change(inputs[0], { target: { value: '1' } });
    fireEvent.change(inputs[1], { target: { value: '2' } });

    fireEvent.submit(screen.getByRole('button', { name: /verify/i }).closest('form') as HTMLFormElement);
    expect(screen.getByText('Please enter the complete code')).toBeInTheDocument();
  });

  it('calls onNext when submitting complete code', () => {
    const onNextMock = vi.fn();
    render(
      <StepVerification
        phoneNumber="0987654321"
        onNext={onNextMock}
        onBack={vi.fn()}
      />
    );
    const inputs = screen.getAllByRole('textbox');
    for (let i = 0; i < 6; i++) {
      fireEvent.change(inputs[i], { target: { value: '1' } });
    }

    fireEvent.submit(screen.getByRole('button', { name: /verify/i }).closest('form') as HTMLFormElement);
    expect(onNextMock).toHaveBeenCalledTimes(1);
  });

  it('handles paste correctly', () => {
    render(
      <StepVerification
        phoneNumber="0987654321"
        onNext={vi.fn()}
        onBack={vi.fn()}
      />
    );

    const container = screen.getAllByRole('textbox')[0].parentElement;
    if (!container) throw new Error("Could not find input container");

    const pasteEvent = new Event('paste', { bubbles: true }) as any;
    pasteEvent.clipboardData = {
      getData: () => '123456'
    };

    fireEvent(container, pasteEvent);

    const inputs = screen.getAllByRole('textbox') as HTMLInputElement[];
    expect(inputs[0].value).toBe('1');
    expect(inputs[5].value).toBe('6');
  });

  it('calls onBack when back button is clicked', () => {
    const onBackMock = vi.fn();
    render(
      <StepVerification
        phoneNumber="0987654321"
        onNext={vi.fn()}
        onBack={onBackMock}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(onBackMock).toHaveBeenCalledTimes(1);
  });
});
