import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Security from '../Security';

vi.mock('@/components/settings/componentsForSettings/HeaderForSettings', () => ({
  default: () => <div data-testid="settings-header">Header</div>
}));
vi.mock('@/components/settings/componentsForSettings/SettingsContentLayout', () => ({
  default: ({ children }: any) => <div data-testid="settings-layout">{children}</div>
}));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
}));

describe('Security Settings Page', () => {
  it('renders the core layout and header successfully', () => {
    render(<Security />);
    expect(screen.getByTestId('settings-layout')).toBeInTheDocument();
    expect(screen.getByTestId('settings-header')).toBeInTheDocument();
  });
});
