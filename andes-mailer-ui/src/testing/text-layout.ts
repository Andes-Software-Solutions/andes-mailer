/**
 * Gives jsdom the text measurements it lacks. The rich text editor scrolls to the cursor a frame
 * after it takes focus, so without them it throws once the test is over.
 */
export function stubTextLayout(): void {
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
}
