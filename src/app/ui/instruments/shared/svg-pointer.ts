/** Pointer position in the user space of `svg`, including every ancestor transform. */
export function toLocal(svg: SVGSVGElement, event: PointerEvent | WheelEvent): { x: number; y: number } {
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(ctm.inverse());
  return { x: p.x, y: p.y };
}
