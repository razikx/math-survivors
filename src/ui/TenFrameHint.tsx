import type { VisualHintModel } from '../math/types';

interface Props {
  hint: VisualHintModel;
  revealMissing?: boolean;
}

interface FrameCell {
  kind: 'empty' | 'cyan' | 'amber' | 'hollow';
}

function renderTenFrame(cells: FrameCell[], keyPrefix: string) {
  return (
    <svg
      key={keyPrefix}
      className="ten-frame-svg"
      viewBox="0 0 110 46"
      role="img"
      aria-label="Ten frame visual hint"
    >
      <rect x="1" y="1" width="108" height="44" rx="6" fill="#0B132B" stroke="#334155" strokeWidth="1.5" />
      {cells.map((cell, idx) => {
        const col = idx % 5;
        const row = Math.floor(idx / 5);
        const cx = 13 + col * 21;
        const cy = 13 + row * 20;
        return (
          <g key={keyPrefix + '-' + idx}>
            <rect
              x={3 + col * 21}
              y={3 + row * 20}
              width="20"
              height="20"
              rx="3"
              fill="none"
              stroke="#1E293B"
              strokeWidth="1"
            />
            {cell.kind === 'cyan' && <circle cx={cx} cy={cy} r="6.5" fill="#38BDF8" />}
            {cell.kind === 'amber' && <circle cx={cx} cy={cy} r="6.5" fill="#FBBF24" />}
            {cell.kind === 'hollow' && (
              <circle
                cx={cx}
                cy={cy}
                r="6"
                fill="none"
                stroke="#FB7185"
                strokeWidth="1.8"
                strokeDasharray="3 2"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function TenFrameHint({ hint, revealMissing = false }: Props) {
  if (hint.kind === 'array' || hint.kind === 'groups') {
    const rawRows = hint.kind === 'array' ? hint.rows : hint.groups;
    const rawCols = hint.kind === 'array' ? hint.cols : hint.perGroup;

    // Compact cluster badge when grid exceeds 10x10 so console never crowds
    if (rawRows > 10 || rawCols > 10) {
      return (
        <div className="hint-strip">
          <span className="hint-cluster-pill">
            {rawRows} groups of {rawCols}
          </span>
        </div>
      );
    }

    const rows = Math.max(1, rawRows);
    const cols = Math.max(1, rawCols);
    const dense = rows > 5 || cols > 6;
    const stepX = dense ? 10 : 15;
    const stepY = dense ? 9 : 13;
    const dotR = dense ? 3.2 : 4.5;
    const padX = dense ? 8 : 11;
    const padY = dense ? 7 : 10;
    const w = (cols - 1) * stepX + padX * 2;
    const h = (rows - 1) * stepY + padY * 2;

    return (
      <div className="hint-strip">
        <svg
          className="array-hint-svg"
          viewBox={'0 0 ' + w + ' ' + h}
          role="img"
          aria-label={rows + ' by ' + cols + ' dot array hint'}
        >
          <rect x="1" y="1" width={w - 2} height={h - 2} rx="6" fill="#0B132B" stroke="#334155" strokeWidth="1.2" />
          {Array.from({ length: rows }).map((_, r) =>
            Array.from({ length: cols }).map((__, c) => (
              <circle
                key={r + '-' + c}
                cx={padX + c * stepX}
                cy={padY + r * stepY}
                r={dotR}
                fill={r % 2 === 0 ? '#38BDF8' : '#FBBF24'}
              />
            )),
          )}
        </svg>
      </div>
    );
  }

  const allCells: FrameCell[] = [];
  if (hint.kind === 'count') {
    for (let i = 0; i < Math.min(20, hint.count); i += 1) {
      allCells.push({ kind: 'cyan' });
    }
  } else if (hint.kind === 'add') {
    const a = Math.min(10, hint.a);
    const b = Math.min(10, hint.b);
    for (let i = 0; i < a; i += 1) allCells.push({ kind: 'cyan' });
    for (let i = 0; i < b; i += 1) allCells.push({ kind: 'amber' });
  } else if (hint.kind === 'sub') {
    const total = Math.min(20, hint.total);
    const take = Math.min(total, hint.take);
    const keep = total - take;
    for (let i = 0; i < keep; i += 1) allCells.push({ kind: 'cyan' });
    for (let i = 0; i < take; i += 1) allCells.push({ kind: 'hollow' });
  } else if (hint.kind === 'bond') {
    const known = Math.min(20, hint.known);
    const missing = Math.min(20 - known, hint.missing);
    for (let i = 0; i < known; i += 1) allCells.push({ kind: 'cyan' });
    for (let i = 0; i < missing; i += 1) {
      allCells.push({ kind: revealMissing ? 'amber' : 'hollow' });
    }
  }

  const frameCount = allCells.length > 10 ? 2 : 1;
  const frames: FrameCell[][] = [];
  for (let f = 0; f < frameCount; f += 1) {
    const slice: FrameCell[] = [];
    for (let i = 0; i < 10; i += 1) {
      slice.push(allCells[f * 10 + i] || { kind: 'empty' });
    }
    frames.push(slice);
  }

  return (
    <div className="hint-strip">
      {frames.map((frame, idx) => renderTenFrame(frame, 'tf-' + idx))}
    </div>
  );
}
