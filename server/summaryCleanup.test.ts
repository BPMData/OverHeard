import { describe, expect, it } from 'vitest';
import { cleanupUserPrompt, NO_LESSON, parseCleanupReply, readHints } from './summaryCleanup.ts';

const LINES = Array.from({ length: 30 }, (_, i) => `Line ${i + 1} of the lesson.`);

describe('cleanup prompt', () => {
  it('numbers every line and tags only the ones that stand out', () => {
    const hints = readHints(
      LINES.map((_, i) =>
        i === 2 ? { volumeDb: -55 } : i === 4 ? { confidence: 0.3, micOffSeconds: 600 } : { volumeDb: -22 }
      ),
      LINES.length
    );
    const prompt = cleanupUserPrompt(LINES, hints);
    expect(prompt).toContain('\n1 Line 1 of the lesson.\n');
    expect(prompt).toContain('\n3 (quiet) Line 3 of the lesson.\n');
    expect(prompt).toContain('\n--- mic off 10 min ---\n5 (unsure) Line 5 of the lesson.\n');
    expect(prompt.match(/\(quiet\)/g)).toHaveLength(1);
  });

  it('ignores hints that do not line up with the lines, and works without any', () => {
    expect(readHints([{ volumeDb: -20 }], LINES.length)).toBeNull();
    expect(readHints([null, 'x', { volumeDb: 5, confidence: 2 }], 3)).toEqual([null, null, {}]);
    expect(cleanupUserPrompt(['one', '', 'three'], null)).toContain('\n1 one\n3 three\n');
  });
});

describe('cleanup reply', () => {
  it('reads changes, asides and the summary in loose formatting', () => {
    const reply = parseCleanupReply(
      [
        '**CHANGES:**',
        '- 3 drop',
        'Line 7: fix "Get current X from the robot."',
        '3 fix something else',
        '## ASIDES',
        '10–14 – **ACE and REACH schools**',
        'SUMMARY',
        '- Robots read their position.',
      ].join('\n'),
      LINES
    );
    expect(reply.cleanup).toEqual({
      drops: [3],
      fixes: [{ line: 7, text: 'Get current X from the robot.' }],
      asides: [{ from: 10, to: 14, label: 'ACE and REACH schools' }],
    });
    expect(reply.summary).toBe('- Robots read their position.');
  });

  it('leaves out anything that could damage the lecture', () => {
    const reply = parseCleanupReply(
      [
        'CHANGES',
        '0 drop',
        '31 drop',
        `2 fix ${'a much longer line than the original '.repeat(3)}`,
        '4 fix Line 4 of the lesson.',
        'ASIDES',
        '5-4 Backwards',
        '1-20 Most of the lecture',
        '6-9 First',
        '8-12 Overlaps the first',
        'SUMMARY',
        '- A point.',
      ].join('\n'),
      LINES
    );
    expect(reply.cleanup).toEqual({ drops: [], fixes: [], asides: [{ from: 6, to: 9, label: 'First' }] });
  });

  it('drops nothing when the model wants to drop most of the lecture', () => {
    const changes = LINES.slice(0, 16).map((_, i) => `${i + 1} drop`);
    const reply = parseCleanupReply(['CHANGES', ...changes, 'SUMMARY', '- A point.'].join('\n'), LINES);
    expect(reply.cleanup.drops).toEqual([]);
  });

  it('treats an answer without parts as a summary only', () => {
    expect(parseCleanupReply('- Just a summary.', LINES)).toEqual({
      summary: '- Just a summary.',
      cleanup: { drops: [], fixes: [], asides: [] },
    });
    expect(parseCleanupReply(`CHANGES\nNONE\nASIDES\nNONE\nSUMMARY\n${NO_LESSON}`, LINES).summary).toBe(NO_LESSON);
  });
});

describe('cleanup on a real lecture excerpt', () => {
  it('drops the side talk, fixes the mishears, folds the tangent and keeps the summary', async () => {
    const { readFileSync } = await import('node:fs');
    const fixture = JSON.parse(readFileSync(new URL('./fixtures/lecture-4a-excerpt.json', import.meta.url), 'utf8'));
    const reply = parseCleanupReply(fixture.reply, fixture.lines);
    expect(reply.cleanup).toEqual({
      drops: [7, 13, 14],
      fixes: [
        { line: 18, text: 'Get current' },
        { line: 19, text: 'Under X2 and get current Y under Y2' },
      ],
      asides: [{ from: 3, to: 10, label: 'The ACE and REACH schools' }],
    });
    expect(reply.summary).toMatch(/^- You started the digital doodle tutorial/);
    expect(reply.summary).not.toContain('CHANGES');
  });
});
