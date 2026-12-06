import { Move } from 'lucide-react';
import React, { useRef, useState } from 'react';

import { useTranslation } from '../../i18n';
import { formatCoverPosition, parseCoverPosition } from '../../utils/coverPosition';

interface CoverPositionerProps {
  /** False while a trip is being created: there is no saved trip to hold a position yet. */
  editable: boolean;
  src: string;
  /** `x% y%`, or null for centred. */
  position: string | null;
  onChange: (position: string) => void;
  /** Size and shape of the frame, as the form lays out its cover. */
  className: string;
  /** Buttons laid over the photo; a press on them never starts a drag. */
  children?: React.ReactNode;
}

const KEY_STEP = 5;
const clamp = (n: number) => Math.min(100, Math.max(0, n));

/**
 * The cover of the edit form as a frame the photo can be dragged inside, to choose the part that
 * stays in view when the dashboard crops it. Arrow keys move it too. Dragging right moves the
 * photo right, so the part on its left comes into view.
 */
export default function CoverPositioner({
  editable,
  src,
  position,
  onChange,
  className,
  children,
}: CoverPositionerProps): React.ReactElement {
  const { t } = useTranslation();
  const frame = useRef<HTMLDivElement>(null);
  const natural = useRef({ w: 0, h: 0 });
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);
  const [touched, setTouched] = useState(false);
  const focus = parseCoverPosition(position);

  // How far the photo overhangs the frame on each side axis, at the size `object-fit: cover` draws it.
  const overflow = () => {
    const box = frame.current;
    const { w, h } = natural.current;
    if (!box || !w || !h) return { x: 0, y: 0 };
    const scale = Math.max(box.clientWidth / w, box.clientHeight / h);
    return { x: Math.max(0, w * scale - box.clientWidth), y: Math.max(0, h * scale - box.clientHeight) };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editable) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: focus.x, y: focus.y };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    if (!editable || !start) return;
    const room = overflow();
    setTouched(true);
    onChange(
      formatCoverPosition({
        x: room.x > 0.5 ? clamp(start.x - ((e.clientX - start.px) / room.x) * 100) : start.x,
        y: room.y > 0.5 ? clamp(start.y - ((e.clientY - start.py) / room.y) * 100) : start.y,
      })
    );
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, [number, number]> = {
      ArrowLeft: [-KEY_STEP, 0],
      ArrowRight: [KEY_STEP, 0],
      ArrowUp: [0, -KEY_STEP],
      ArrowDown: [0, KEY_STEP],
    };
    const move = step[e.key];
    if (!editable || !move) return;
    e.preventDefault();
    setTouched(true);
    onChange(formatCoverPosition({ x: clamp(focus.x + move[0]), y: clamp(focus.y + move[1]) }));
  };

  return (
    <div
      ref={frame}
      role="group"
      tabIndex={editable ? 0 : undefined}
      aria-label={editable ? t('trip.form.coverDrag') : undefined}
      className={`relative overflow-hidden ${editable ? 'cursor-grab touch-none select-none active:cursor-grabbing' : ''} ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={onKeyDown}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        className="pointer-events-none h-full w-full object-cover"
        style={{ objectPosition: formatCoverPosition(focus) }}
        onLoad={(e) => {
          natural.current = { w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight };
        }}
      />
      {editable && !touched && (
        <span className="bg-surface/85 pointer-events-none absolute start-2 top-2 flex items-center gap-1 rounded-lg px-2 py-1 text-caption font-medium text-content backdrop-blur-sm">
          <Move size={12} /> {t('trip.form.coverDrag')}
        </span>
      )}
      <div onPointerDown={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}
