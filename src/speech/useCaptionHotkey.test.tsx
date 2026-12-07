// @vitest-environment jsdom
import { cleanup, fireEvent, render, renderHook } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCaptionHotkey } from './useCaptionHotkey';

afterEach(cleanup);

function setup() {
  const toggle = vi.fn();
  const onButton = vi.fn();
  const view = render(
    <div>
      <button type="button" onClick={onButton}>
        Columns
      </button>
      <input aria-label="Room" />
    </div>
  );
  renderHook(() => useCaptionHotkey('columns', toggle));
  const button = view.getByRole('button', { name: 'Columns' });
  return { toggle, onButton, button, input: view.getByRole('textbox') };
}

// Space on a focused button: a browser clicks it on keyup unless the key was default-prevented.
function pressSpace(target: Element) {
  const down = fireEvent.keyDown(target, { key: ' ', code: 'Space' });
  const up = fireEvent.keyUp(target, { key: ' ', code: 'Space' });
  if (down && up && target instanceof HTMLButtonElement) target.click();
}

function mouseClick(button: HTMLElement) {
  fireEvent.pointerDown(button);
  button.focus();
  fireEvent.click(button);
}

describe('useCaptionHotkey', () => {
  it('toggles the mic with Space when nothing is focused', () => {
    const { toggle } = setup();
    pressSpace(document.body);
    expect(toggle).toHaveBeenCalledTimes(1);
  });

  it('gives Space to the mic, not the button, after a mouse click on a button', () => {
    const { toggle, onButton, button } = setup();
    mouseClick(button);
    expect(onButton).toHaveBeenCalledTimes(1);

    pressSpace(button);
    expect(toggle).toHaveBeenCalledTimes(1);
    expect(onButton).toHaveBeenCalledTimes(1);
  });

  it('lets a button reached with the keyboard take Space', () => {
    const { toggle, onButton, button } = setup();
    fireEvent.keyDown(document.body, { key: 'Tab', code: 'Tab' });
    button.focus();

    pressSpace(button);
    expect(onButton).toHaveBeenCalledTimes(1);
    expect(toggle).not.toHaveBeenCalled();
  });

  it('treats Tab right after a click as keyboard focus', () => {
    const { toggle, onButton, button, input } = setup();
    mouseClick(button);
    input.focus();
    fireEvent.keyDown(input, { key: 'Tab', code: 'Tab', shiftKey: true });
    button.focus();

    pressSpace(button);
    expect(onButton).toHaveBeenCalledTimes(2);
    expect(toggle).not.toHaveBeenCalled();
  });

  it('never takes Space from a text field, even one that was clicked', () => {
    const { toggle, input } = setup();
    fireEvent.pointerDown(input);
    input.focus();
    pressSpace(input);
    expect(toggle).not.toHaveBeenCalled();
  });

  it('leaves Space alone while a modal dialog is open', () => {
    const { toggle } = setup();
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    document.body.appendChild(dialog);
    pressSpace(document.body);
    dialog.remove();
    expect(toggle).not.toHaveBeenCalled();
  });
});
