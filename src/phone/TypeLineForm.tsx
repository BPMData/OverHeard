import { useState } from 'react';

/** Types a lecture line by hand, for when the microphone isn't available. */
export function TypeLineForm({ onAddLine }: { onAddLine: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <form
      className="oh-type-line"
      onSubmit={(event) => {
        event.preventDefault();
        if (!text.trim()) return;
        onAddLine(text);
        setText('');
      }}
    >
      <label>
        <span>Type a line</span>
        <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Say it in English" />
      </label>
      <button type="submit" disabled={!text.trim()}>
        Add
      </button>
    </form>
  );
}
