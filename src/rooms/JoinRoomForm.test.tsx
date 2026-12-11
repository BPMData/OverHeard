// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JoinRoomForm } from './StudentRoom';
import { pageTextFor } from './pageText';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const join = (value: string) => {
  fireEvent.change(screen.getByRole('textbox'), { target: { value } });
  fireEvent.click(screen.getByRole('button', { name: /Join room|Entrar/ }));
};

describe('join a room by code', () => {
  it('says what a code cannot have instead of doing nothing', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign, origin: 'https://overheard.example' });
    render(<JoinRoomForm page={pageTextFor('en')} />);
    join('murphy cse#4a');
    expect(screen.getByRole('alert').textContent).toBe(
      'Room codes can’t have spaces, “#”. Use only letters, numbers, - and _.'
    );
    join('ab');
    expect(screen.getByRole('alert').textContent).toBe('Room codes have 3 to 40 characters. This one has 2.');
    expect(assign).not.toHaveBeenCalled();
  });

  it('opens a room whose code has underscores', () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign, origin: 'https://overheard.example' });
    render(<JoinRoomForm page={pageTextFor('en')} />);
    join('MURPHY_CSE_4A');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(assign).toHaveBeenCalledWith('https://overheard.example/murphy_cse_4a');
  });

  it('speaks the student page language', () => {
    render(<JoinRoomForm page={pageTextFor('es')} />);
    join('_murphy');
    expect(screen.getByRole('alert').textContent).toBe('Los códigos de sala empiezan con una letra o un número.');
  });
});
