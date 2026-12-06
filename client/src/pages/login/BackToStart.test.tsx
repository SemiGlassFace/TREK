import { describe, expect, it } from 'vitest';
import { render, screen } from '../../../tests/helpers/render';
import BackToStart from './BackToStart';

// FE-PAGE-LOGIN-BACK-001 onwards

describe('BackToStart', () => {
  it('FE-PAGE-LOGIN-BACK-001: is a link to the start page, so a visitor who opened the sign-in form can leave it', () => {
    render(<BackToStart />);
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/');
  });
});
