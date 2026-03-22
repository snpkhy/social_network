import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Devices from '../Devices';

vi.mock('@/components/settings/componentsForSettings/HeaderForSettings', () => ({
  default: () => <div data-testid="settings-header">Header</div>
}));
vi.mock('@/components/settings/componentsForSettings/SettingsContentLayout', () => ({
  default: ({ children }: any) => <div data-testid="settings-layout">{children}</div>
}));

describe('Devices Settings Page', () => {
  it('renders the core layout and header successfully', () => {
    render(<Devices />);
    expect(screen.getByTestId('settings-layout')).toBeInTheDocument();
    expect(screen.getByTestId('settings-header')).toBeInTheDocument();
  });
});
