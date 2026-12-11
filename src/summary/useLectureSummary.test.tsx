// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LectureEntry } from '../conversation/lectureState';
import { MIN_SUMMARY_LINES, type LectureSummary } from './protocol';
import { resetSummaryStatus } from './summaryApi';
import { SummaryRow } from './SummaryRow';
import { cleanupPlan, summaryHints, useLectureSummary } from './useLectureSummary';

const lines = (count: number): LectureEntry[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `l${i}`,
    timestamp: i,
    english: `Line ${i}`,
    translations: {},
    failedLangs: {},
  }));

function mockServer(english = '- Plants make food from light.') {
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
    url.endsWith('/status')
      ? new Response(JSON.stringify({ available: true }))
      : new Response(JSON.stringify({ ok: true, english }))
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => resetSummaryStatus());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('useLectureSummary', () => {
  it('offers a summary when a long lecture stops, and not for a short one', async () => {
    mockServer();
    const setSummary = vi.fn();
    const { result, rerender } = renderHook(
      (props: { count: number; isListening: boolean }) =>
        useLectureSummary({
          entries: lines(props.count),
          summary: null,
          setSummary,
          isListening: props.isListening,
          roomJustEnded: false,
          inLecture: true,
        }),
      { initialProps: { count: MIN_SUMMARY_LINES - 1, isListening: true } }
    );
    await waitFor(() => expect(result.current.available).toBe(true));
    rerender({ count: MIN_SUMMARY_LINES - 1, isListening: false });
    expect(result.current.offerVisible).toBe(false);
    rerender({ count: MIN_SUMMARY_LINES, isListening: false });
    expect(result.current.offerVisible).toBe(true);
    act(() => result.current.dismissOffer());
    expect(result.current.offerVisible).toBe(false);
  });

  it('makes the summary from the English lines and records how many there were', async () => {
    const fetchMock = mockServer();
    const setSummary = vi.fn();
    const { result } = renderHook(() =>
      useLectureSummary({
        entries: lines(MIN_SUMMARY_LINES),
        summary: null,
        setSummary,
        isListening: false,
        roomJustEnded: false,
        inLecture: true,
      })
    );
    await waitFor(() => expect(result.current.canMake).toBe(true));
    await act(() => result.current.make());
    const body = JSON.parse(String(fetchMock.mock.calls.at(-1)![1]!.body));
    expect(body.lines).toHaveLength(MIN_SUMMARY_LINES);
    expect(setSummary).toHaveBeenCalledWith(
      expect.objectContaining({ english: '- Plants make food from light.', lineCount: MIN_SUMMARY_LINES })
    );
  });

  it('asks for the cleanup in the same request and applies it before saving the summary', async () => {
    const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
      url.endsWith('/status')
        ? new Response(JSON.stringify({ available: true }))
        : new Response(
            JSON.stringify({
              ok: true,
              english: '- Loops repeat code.',
              cleanup: {
                drops: [2],
                fixes: [{ line: 3, text: 'Fixed line' }],
                asides: [{ from: 4, to: 5, label: 'A tangent' }],
              },
            })
          )
    );
    vi.stubGlobal('fetch', fetchMock);
    const setSummary = vi.fn();
    const applyCleanup = vi.fn(async () => 1);
    const entries = lines(MIN_SUMMARY_LINES);
    entries[0] = { ...entries[0], confidence: 0.4 };
    const { result } = renderHook(() =>
      useLectureSummary({
        entries,
        summary: null,
        setSummary,
        isListening: false,
        roomJustEnded: false,
        inLecture: true,
        applyCleanup,
      })
    );
    await waitFor(() => expect(result.current.canMake).toBe(true));
    await act(() => result.current.make());
    expect(fetchMock.mock.calls.filter(([url]) => !String(url).endsWith('/status'))).toHaveLength(1);
    const body = JSON.parse(String(fetchMock.mock.calls.at(-1)![1]!.body));
    expect(body.cleanup).toBe(true);
    expect(body.hints[0]).toEqual({ confidence: 0.4 });
    expect(applyCleanup).toHaveBeenCalledWith({
      drops: [{ id: 'l1', english: 'Line 1' }],
      fixes: [{ id: 'l2', english: 'Line 2', text: 'Fixed line', translations: {} }],
      asides: [{ ids: ['l3', 'l4'], label: 'A tangent' }],
    });
    // One line was dropped, so the summary covers one line fewer
    expect(setSummary).toHaveBeenCalledWith(expect.objectContaining({ lineCount: MIN_SUMMARY_LINES - 1 }));
  });

  it('sends no hints when no line has any, and maps line numbers to ids', () => {
    expect(summaryHints(lines(3))).toBeUndefined();
    const plan = cleanupPlan(lines(3), { drops: [9], fixes: [], asides: [{ from: 2, to: 3, label: 'x' }] });
    expect(plan).toEqual({ drops: [], fixes: [], asides: [{ ids: ['l1', 'l2'], label: 'x' }] });
  });

  it('marks a summary out of date when lines were added after it', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 500 }))
    );
    const summary: LectureSummary = { english: '- A', createdAt: 1, lineCount: 20, translations: {} };
    const { result } = renderHook(() =>
      useLectureSummary({
        entries: lines(22),
        summary,
        setSummary: vi.fn(),
        isListening: false,
        roomJustEnded: false,
        inLecture: true,
      })
    );
    expect(result.current.outOfDate).toBe(true);
  });
});

describe('SummaryRow', () => {
  it('labels the summary as written by AI and shows each point with its translation', () => {
    const summary: LectureSummary = {
      english: '- Plants make food.\n- It is called photosynthesis.',
      createdAt: 1,
      lineCount: 20,
      translations: { es: '- Las plantas hacen comida.\n- Se llama fotosíntesis.' },
    };
    render(<SummaryRow summary={summary} selectedLangs={['es', 'fr']} fontSize={30} stacked={false} />);
    expect(screen.getAllByText('Not said in class.', { exact: false }).length).toBeGreaterThan(0);
    expect(screen.getByText('It is called photosynthesis.')).toBeTruthy();
    expect(screen.getByText('Se llama fotosíntesis.')).toBeTruthy();
    expect(screen.getByText(/Translating/)).toBeTruthy();
  });
});
