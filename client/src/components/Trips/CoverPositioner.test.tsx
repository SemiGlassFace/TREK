import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '../../../tests/helpers/render';
import CoverPositioner from './CoverPositioner';

// FE-COMP-COVERPOS-001 onwards

// A 16:9 photo (1600x900) in a 400x100 frame is drawn 400x225: 125px of it hang over vertically.
function setup(props: Partial<React.ComponentProps<typeof CoverPositioner>> = {}) {
  const onChange = vi.fn();
  const view = render(
    <CoverPositioner editable src="/a.jpg" position={null} onChange={onChange} className="h-[100px]" {...props}>
      <button type="button">Change</button>
    </CoverPositioner>
  );
  const frame = view.container.firstElementChild as HTMLElement;
  Object.defineProperty(frame, 'clientWidth', { configurable: true, value: 400 });
  Object.defineProperty(frame, 'clientHeight', { configurable: true, value: 100 });
  const img = view.container.querySelector('img') as HTMLImageElement;
  Object.defineProperty(img, 'naturalWidth', { configurable: true, value: 1600 });
  Object.defineProperty(img, 'naturalHeight', { configurable: true, value: 900 });
  fireEvent.load(img);
  return { onChange, frame, img };
}

describe('CoverPositioner', () => {
  beforeEach(() => {
    Element.prototype.setPointerCapture = vi.fn();
  });

  it('FE-COMP-COVERPOS-001: draws the photo at the stored position, centred without one', () => {
    const { img } = setup({ position: '20% 80%' });
    expect(img.style.objectPosition).toBe('20% 80%');
    const centred = setup();
    expect(centred.img.style.objectPosition).toBe('50% 50%');
  });

  it('FE-COMP-COVERPOS-002: dragging the photo down brings the part above it into view', () => {
    const { frame, onChange } = setup({ position: '50% 50%' });
    fireEvent.pointerDown(frame, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 100, clientY: 150 });
    // 50px of drag over 125px of overhang is 40 points: 50 - 40 = 10, and it cannot pass the edge.
    expect(onChange).toHaveBeenLastCalledWith('50% 10%');
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 100, clientY: 400 });
    expect(onChange).toHaveBeenLastCalledWith('50% 0%');
  });

  it('FE-COMP-COVERPOS-003: the horizontal position stays put where the photo does not overhang sideways', () => {
    const { frame, onChange } = setup({ position: '30% 50%' });
    fireEvent.pointerDown(frame, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 250, clientY: 100 });
    expect(onChange).toHaveBeenLastCalledWith('30% 50%');
  });

  it('FE-COMP-COVERPOS-004: the arrow keys move it in steps and stop at the edges', () => {
    const { frame, onChange } = setup({ position: '50% 98%' });
    fireEvent.keyDown(frame, { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith('50% 100%');
    fireEvent.keyDown(frame, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('45% 98%');
  });

  it('FE-COMP-COVERPOS-005: pressing a button laid over the photo does not start a drag', () => {
    const { onChange } = setup();
    const button = screen.getByRole('button', { name: 'Change' });
    fireEvent.pointerDown(button, { pointerId: 1, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(button, { pointerId: 1, clientX: 5, clientY: 80 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('FE-COMP-COVERPOS-006: while a trip is being created it only shows the photo', () => {
    const { frame, onChange } = setup({ editable: false });
    fireEvent.pointerDown(frame, { pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(frame, { pointerId: 1, clientX: 100, clientY: 150 });
    fireEvent.keyDown(frame, { key: 'ArrowDown' });
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByText('Drag to set the crop')).not.toBeInTheDocument();
  });

  it('FE-COMP-COVERPOS-007: the hint goes away once the photo has been moved', () => {
    const { frame } = setup();
    expect(screen.getByText('Drag to set the crop')).toBeInTheDocument();
    fireEvent.keyDown(frame, { key: 'ArrowUp' });
    expect(screen.queryByText('Drag to set the crop')).not.toBeInTheDocument();
  });
});
