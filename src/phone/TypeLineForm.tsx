import { useState } from 'react';
import { ui } from '../i18n/ui';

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
        <span>{ui('typeLineForm.typeALine')}</span>
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={ui('typeLineForm.sayItInEnglish')}
        />
      </label>
      <button type="submit" disabled={!text.trim()}>
        {ui('typeLineForm.add')}
      </button>
    </form>
  );
}
