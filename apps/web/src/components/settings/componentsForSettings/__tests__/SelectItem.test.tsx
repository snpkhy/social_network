import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import SelectItem from '../SelectItem';

describe('SelectItem', () => {
  const options = [
    { value: 'all', label: 'Всі' },
    { value: 'contacts', label: 'Контакти' },
    { value: 'nobody', label: 'Ніхто' },
  ];

  it('renders default label and description', () => {
    render(<SelectItem label="Privacy Test" description="Desc Test" options={options} defaultValue="all" />);
    expect(screen.getByText('Privacy Test')).toBeInTheDocument();
    expect(screen.getByText('Desc Test')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /всі/i })).toBeInTheDocument();
  });

  it('opens dropdown and displays all options', () => {
    render(<SelectItem label="Privacy" options={options} defaultValue="all" />);
    
    const trigger = screen.getByRole('button', { name: /всі/i });
    fireEvent.click(trigger);
    
    expect(screen.getByText('Контакти')).toBeInTheDocument();
    expect(screen.getByText('Ніхто')).toBeInTheDocument();
  });

  it('calls onChange and updates selection when an option is clicked', () => {
    const mockOnChange = vi.fn();
    render(<SelectItem label="Privacy" options={options} defaultValue="all" onChange={mockOnChange} />);
    
    // Open dropdown
    fireEvent.click(screen.getByRole('button', { name: /всі/i }));
    
    // Click option
    fireEvent.click(screen.getByRole('button', { name: 'Контакти' }));
    
    expect(mockOnChange).toHaveBeenCalledWith('contacts');
    
    // Dropdown should close and trigger button should update
    expect(screen.queryByRole('button', { name: 'Ніхто' })).not.toBeInTheDocument();
    expect(screen.getAllByText('Контакти').length).toBeGreaterThan(0);
  });
});
