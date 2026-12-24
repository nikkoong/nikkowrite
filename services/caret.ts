/**
 * Where the cursor is on screen. A textarea will not say, but each line of the
 * script has an invisible copy of its text behind it (see ScriptLine) that
 * wraps the same way and can be measured.
 */

function rectAt(mirror: HTMLElement, offset: number): DOMRect | null {
  const text = mirror.firstChild;
  if (!text || text.nodeType !== Node.TEXT_NODE) return null;
  const range = document.createRange();
  const at = Math.min(offset, text.textContent!.length);
  range.setStart(text, at);
  range.setEnd(text, at);
  return range.getClientRects()[0] ?? range.getBoundingClientRect();
}

const mirrorOf = (field: HTMLTextAreaElement) =>
  field.previousElementSibling as HTMLElement;

/** Is the cursor on the first or last visual row of its field? */
export function atEdge(field: HTMLTextAreaElement, direction: 'up' | 'down'): boolean {
  if (field.value === '') return true;
  const mirror = mirrorOf(field);
  const at = rectAt(
    mirror,
    direction === 'up' ? field.selectionStart : field.selectionEnd
  );
  const edge = rectAt(mirror, direction === 'up' ? 0 : field.value.length);
  return !at || !edge || Math.abs(at.top - edge.top) < at.height / 2;
}

export function caretX(field: HTMLTextAreaElement): number {
  return (
    rectAt(mirrorOf(field), field.selectionStart)?.left ??
    field.getBoundingClientRect().left
  );
}

/** Put the cursor in `field`, on its first or last row, as close to x as it gets. */
export function placeCaretNear(
  field: HTMLTextAreaElement,
  x: number,
  row: 'first' | 'last'
) {
  field.focus({ preventScroll: true });
  const length = field.value.length;
  const mirror = mirrorOf(field);
  const edge = rectAt(mirror, row === 'first' ? 0 : length);
  let best = row === 'first' ? 0 : length;
  if (edge && length > 0) {
    let bestGap = Infinity;
    const step = row === 'first' ? 1 : -1;
    for (let i = best; i >= 0 && i <= length; i += step) {
      const r = rectAt(mirror, i);
      if (!r || Math.abs(r.top - edge.top) > r.height / 2) break;
      const gap = Math.abs(r.left - x);
      if (gap < bestGap) {
        bestGap = gap;
        best = i;
      }
    }
  }
  field.setSelectionRange(best, best);
}
