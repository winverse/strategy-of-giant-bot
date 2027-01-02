'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Choice } from '@/components/Choice';
import { Down, KindSign } from '@/components/icons';
import { useSettings, useUi } from '@/components/Settings';
import type { Holding } from '@/lib/api';
import { isEtf, kindOf } from '@/lib/etfs';
import { type Period, periodNames } from '@/lib/series';
import { isStrategy, MIX, tileOf } from '@/lib/strategies';
import { pct, share, toneOf, type Ui } from '@/lib/ui';

export function Tile({ name }: { name: string }) {
  if (isStrategy(name) || name === MIX)
    return (
      <span className="tile own" aria-hidden="true">
        {tileOf(name)}
      </span>
    );

  const kind = kindOf(name);
  return (
    <span
      className="tile"
      style={{
        background: `var(--${kind}-weak)`,
        color: `var(--${kind}-on)`,
      }}
      aria-hidden="true"
    >
      <KindSign kind={kind} />
    </span>
  );
}

export function Names({
  name,
  children,
}: {
  name: string;
  children?: ReactNode;
}) {
  const ui = useUi();
  return (
    <span className="names">
      <b>{ui.label(name)}</b>
      <span>{children ?? ui.about(name)}</span>
    </span>
  );
}

export function Dot({ name }: { name: string }) {
  return <i className="dot" style={{ background: `var(--${kindOf(name)})` }} />;
}

// Names outside, a thin bar only when there is something to split
export function Stack({
  holdings,
}: {
  holdings: Pick<Holding, 'name' | 'ratio'>[];
}) {
  const { label } = useUi();
  return (
    <span className={`stack ${holdings.length > 1 ? 'many' : ''}`}>
      <span className="keys">
        {holdings.map(({ name, ratio }) => (
          <span key={name} title={`${label(name)} ${share(ratio)}`}>
            <Dot name={name} />
            {label(name)}
            <small>{share(ratio)}</small>
          </span>
        ))}
      </span>
      {holdings.length > 1 && (
        <span className="thin" aria-hidden="true">
          {holdings.map(({ name, ratio }) => (
            <i
              key={name}
              style={{
                flex: `${ratio} 1 0`,
                background: `var(--${kindOf(name)})`,
              }}
            />
          ))}
        </span>
      )}
    </span>
  );
}

export function HoldingRows({ holdings }: { holdings: Holding[] }) {
  const ui = useUi();
  return holdings.map(({ name, ratio, from }) => {
    const row = (
      <>
        <Tile name={name} />
        <Names name={name}>
          {from && (
            <>
              {ui.about(name)}
              <span>
                {ui.t('insteadOf', {
                  n: [...new Set(from.map((x) => x.name))].join('·'),
                })}
              </span>
            </>
          )}
        </Names>
        <span className="num">
          <b>{share(ratio)}</b>
        </span>
      </>
    );
    return isEtf(name) ? (
      <Link key={name} className="item" href={ui.path(name)}>
        {row}
      </Link>
    ) : (
      <div key={name} className="item">
        {row}
      </div>
    );
  });
}

// A small line without axes, coloured by where it ended
export function Spark({
  values,
  width = 96,
  height = 32,
  style,
}: {
  values: number[];
  width?: number;
  height?: number;
  style?: React.CSSProperties;
}) {
  const step = Math.max(1, Math.floor(values.length / 60));
  const points = values.filter(
    (_, i) => i % step === 0 || i === values.length - 1,
  );
  const high = Math.max(...points);
  const low = Math.min(...points);
  const y = (value: number) =>
    (3 + ((high - value) / (high - low || 1)) * (height - 6)).toFixed(1);
  const up = points[points.length - 1] >= points[0];

  return (
    <svg
      className={style ? undefined : 'spark'}
      style={style}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d={`M0 ${y(points[0])}H${width}`}
        stroke="var(--axis)"
        strokeDasharray="2 3"
        vectorEffect="non-scaling-stroke"
      />
      <path
        d={points
          .map(
            (value, i) =>
              `${i ? 'L' : 'M'}${((i / (points.length - 1)) * width).toFixed(1)} ${y(value)}`,
          )
          .join('')}
        fill="none"
        stroke={`var(--${up ? 'up' : 'down'}-mark)`}
        strokeWidth="1.8"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function Pct({
  value,
  digits = 2,
  boxed = false,
}: {
  value: number;
  digits?: number;
  boxed?: boolean;
}) {
  return (
    <span className={`${boxed ? 'pct ' : ''}${toneOf(value)}`}>
      {pct(value, digits)}
    </span>
  );
}

// The rebalancing days in force: one day for all, or each one's best
const planText = (
  ui: Ui,
  { every, on }: ReturnType<typeof useSettings>['plan'],
) => {
  if (every === 'day') return ui.t('everyDay');
  if (on === 'best')
    return `${ui.t(every === 'week' ? 'everyWeek' : 'everyMonth')} · ${ui.t('bestDay')}`;
  return ui.planDay(`${every[0]}${on}`);
};

export function PlanButton({ children }: { children?: ReactNode }) {
  const { open, plan } = useSettings();
  const ui = useUi();
  return (
    <button type="button" className="plan" onClick={() => open('plan')}>
      <span className="sub">{ui.t('rebalance')}</span>
      <b>{children ?? planText(ui, plan)}</b>
      <Down />
    </button>
  );
}

// Equibles lets its prices be shown with these words beside them, linked
// without nofollow; a logo alone does not meet that
export function Credit() {
  return (
    <a
      className="by"
      href="https://equibles.com"
      target="_blank"
      rel="noopener"
    >
      Data by Equibles
    </a>
  );
}

export function When({ asOf, plan }: { asOf: string; plan?: string }) {
  const ui = useUi();
  return (
    <div className="when">
      <b>{ui.t('asOf', { d: ui.day(asOf) })}</b>
      <PlanButton>{plan && ui.planDay(plan)}</PlanButton>
      <Credit />
    </div>
  );
}

export function PeriodChoice({
  value,
  onChange,
}: {
  value: Period;
  onChange: (period: Period) => void;
}) {
  const { t } = useUi();
  return (
    <Choice
      label={t('chart')}
      value={value}
      options={periodNames.map((name) => [name, t(name)] as const)}
      onChange={onChange}
    />
  );
}
