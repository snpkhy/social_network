import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Privacy from '../Privacy';

vi.mock('@/components/settings/componentsForSettings/HeaderForSettings', () => ({
  default: () => <div data-testid="header">HeaderForSettings</div>
}));
vi.mock('@/components/settings/componentsForSettings/SettingsContentLayout', () => ({
  default: ({ children }: any) => <div data-testid="layout">{children}</div>
}));
vi.mock('@/components/settings/componentsForSettings/SettingsCard', () => ({
  default: ({ title, children }: any) => (
    <div data-testid="card">
      <h3>{title}</h3>
      {children}
    </div>
  )
}));
vi.mock('@/components/settings/componentsForSettings/ToggleItem', () => ({
  default: ({ label }: any) => <div data-testid={`toggle-${label}`}>{label}</div>
}));
vi.mock('@/components/settings/componentsForSettings/SelectItem', () => ({
  default: ({ label }: any) => <div data-testid={`select-${label}`}>{label}</div>
}));

describe('Privacy Settings', () => {
  it('renders all privacy sections and layout', () => {
    render(<Privacy />);

    expect(screen.getByTestId('layout')).toBeInTheDocument();
    expect(screen.getByTestId('header')).toBeInTheDocument();

    expect(screen.getByText('Конфіденційність')).toBeInTheDocument();
    expect(screen.getByText('Повідомлення')).toBeInTheDocument();
    expect(screen.getByText('Групи та канали')).toBeInTheDocument();
    expect(screen.getByText('Дані та приватність')).toBeInTheDocument();
  });

  it('renders specific toggle and select items', () => {
    render(<Privacy />);

    expect(screen.getByTestId('select-Фото профілю')).toBeInTheDocument();
    expect(screen.getByTestId('toggle-Час останнього відвідування')).toBeInTheDocument();
    expect(screen.getByTestId('select-Голосові повідомлення')).toBeInTheDocument();
    expect(screen.getByTestId('toggle-Зберігати історію чатів')).toBeInTheDocument();
  });
});
