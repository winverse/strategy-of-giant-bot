'use client';

import { Tabs } from '@base-ui/react/tabs';
import { Fragment, useState } from 'react';
import { Chips } from '@/components/Choice';
import { Arrow } from '@/components/icons';
import {
  HoldingRows,
  Pct,
  PeriodChoice,
  PlanButton,
  Stack,
  Tile,
} from '@/components/parts';
import { Plot } from '@/components/Plot';
import { useUi } from '@/components/Settings';
import { BackButton } from '@/components/Shell';
import { EveryChoice, usePlanChoice } from '@/components/Sheets';
import { HeartButton } from '@/components/Watch';
import { kindOf } from '@/lib/etfs';
import { toLine } from '@/lib/lines';
import {
  factsOf,
  fallsFrom,
  type Period,
  returnOf,
  startOf,
  yearlyOf,
  yearsIn,
  yearsOf,
} from '@/lib/series';
import { daysBeforePublished, makerOf, UNEMPLOYMENT } from '@/lib/strategies';
import { pct, signed, toneOf } from '@/lib/ui';
import type { StrategyView } from '@/lib/views';
import type { Word } from '@/lib/words';

export type Detail = 'byYear' | 'history' | 'rules';

function Chart({ view }: { view: StrategyView }) {
  const ui = useUi();
  const { t } = ui;
  const [period, setPeriod] = useState<Period>('p5y');
  const [compared, setCompared] = useState<string[]>([]);
  const [read, setRead] = useState<number | null>(null);
  const { dates, line, name } = view;
  const from = startOf(dates, period);
  const total = returnOf(line, from);
  const last = dates[dates.length - 1];
  const early = Math.max(0, daysBeforePublished(name, dates) - from);
  const others = view.others
    .map((x) => ({ ...x, total: returnOf(x.line, from) }))
    // The benchmark first, then the best
    .sort((a, b) =>
      a.name === '60/40' ? -1 : b.name === '60/40' ? 1 : b.total - a.total,
    );
  const own = toLine(ui, view, from, 0);
  const picked = compared.flatMap((x) =>
    others.filter((other) => other.name === x),
  );
  const shown = read === null ? total : (own.values[read] ?? total);
  const facts = factsOf(line, dates, from);

  return (
    <div className="two">
      <section className="panel fill">
        <div className="headbar">
          <div>
            <p className={`big ${toneOf(shown)}`}>{pct(shown)}</p>
            <p className="sub">
              {ui.day(dates[from], true)}
              {ui.lang === 'ko' ? ' ~ ' : ' – '}
              {ui.day(last, last.slice(0, 4) !== dates[from].slice(0, 4))}
            </p>
          </div>
          <PeriodChoice value={period} onChange={setPeriod} />
        </div>
        <Plot
          dates={dates.slice(from)}
          height={[260, 300]}
          area={!picked.length}
          early={early}
          onRead={setRead}
          series={[
            {
              ...own,
              width: 2.4,
              label: picked.length > 0,
              color: picked.length
                ? own.color
                : `var(--${total >= 0 ? 'up' : 'down'}-mark)`,
            },
            ...picked.map((other, i) => toLine(ui, other, from, i + 1)),
          ]}
        />
        <p
          className="sub"
          style={{ margin: '12px 0 4px', fontSize: 'var(--t-13)' }}
        >
          {t('drawdown')}
        </p>
        <div className="flat">
          <Plot
            dates={dates.slice(from)}
            height={[120, 120]}
            area
            floor
            early={early}
            series={[
              {
                name: ui.label(name),
                values: fallsFrom(line, from),
                color: 'var(--sub)',
                width: 1.8,
              },
            ]}
          />
        </div>
        <div style={{ marginTop: 16 }}>
          <Chips
            label={t('compare')}
            value={compared}
            options={others.map((x) => [x.name, ui.label(x.name)] as const)}
            // Four lines at most: a fourth to compare replaces the first
            onChange={(names) => setCompared(names.slice(-3))}
          />
        </div>
      </section>

      <div className="col">
        <section className="panel now">
          <h2 className="h2">{t('now')}</h2>
          <Ring view={view} />
          <div>
            <HoldingRows holdings={view.now.holdings} />
          </div>
        </section>
        <section className="panel">
          <div className="row between">
            <h2 className="h2">{t('perf')}</h2>
            <span className="sub">{t(period)}</span>
          </div>
          <dl className="facts">
            {(
              [
                ['cagr', pct(facts.yearly, 1)],
                ['fall', pct(facts.fall, 1)],
                [
                  'vol',
                  facts.volatility === null
                    ? '–'
                    : `${facts.volatility.toFixed(1)}%`,
                ],
                ['upMonths', `${facts.up}/${facts.months}`],
              ] as const
            ).map(([word, value]) => (
              <div key={word}>
                <dt>{t(word)}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </div>
  );
}

function Ring({ view }: { view: StrategyView }) {
  const ui = useUi();
  const { holdings, mode } = view.now;
  const starts = holdings.map((_, i) =>
    holdings.slice(0, i).reduce((sum, { ratio }) => sum + ratio, 0),
  );
  return (
    <div className="donut">
      <svg viewBox="0 0 40 40" width="176" aria-hidden="true">
        {holdings.map(({ name, ratio }, i) => {
          const length = ratio - (holdings.length > 1 ? 1 : 0);
          return (
            <circle
              key={name}
              r="15.915"
              cx="20"
              cy="20"
              fill="none"
              stroke={`var(--${kindOf(name)})`}
              strokeWidth="4"
              strokeDasharray={`${length} ${100 - length}`}
              strokeDashoffset={25 - starts[i]}
            />
          );
        })}
      </svg>
      <div>
        {ui.t(mode)}
        <small>{ui.planDay(view.plan)}</small>
      </div>
    </div>
  );
}

// One bar for each day one could rebalance on: press one, every chart follows
function DayPanel({ view }: { view: StrategyView }) {
  const ui = useUi();
  const { t } = ui;
  const { choose, pending } = usePlanChoice();
  const { every, plan, dates } = view;
  const bars = Object.entries(view.finals).map(([key, final]) => ({
    key,
    value: yearlyOf(final / 100, dates),
  }));
  const values = bars.map(({ value }) => value);
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const span = high - low || 1;
  const zero = (-low / span) * 120;
  const best = values.indexOf(high);
  const chosen = bars.findIndex(({ key }) => key === plan);

  return (
    <section className="panel" aria-busy={pending}>
      <div className="headbar">
        <div>
          <h2 className="h2">{t('dayReturns')}</h2>
          <p className="sub">
            {t('dayNote', { n: Math.round(yearsIn(dates)) })}
          </p>
        </div>
        <EveryChoice />
      </div>
      <div className={`days n${bars.length}`}>
        {bars.map(({ key, value }, i) => {
          const named =
            i === chosen ||
            (i === best && Math.abs(i - chosen) > 5) ||
            bars.length < 6;
          const tall = (Math.abs(value) / span) * 120;
          const text = `${ui.planDay(key)} ${pct(value, 1)}`;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={i === chosen}
              aria-label={text}
              title={text}
              onClick={() =>
                key === 'd'
                  ? choose('day', 'best')
                  : choose(
                      key[0] === 'w' ? 'week' : 'month',
                      Number(key.slice(1)),
                    )
              }
            >
              {named && (
                <b
                  style={{
                    bottom: zero + Math.max(0, value / span) * 120 + 26,
                  }}
                >
                  {pct(value, 1)}
                </b>
              )}
              <i
                style={{
                  bottom: zero + Math.min(0, value / span) * 120 + 24,
                  height: Math.max(3, tall),
                }}
              />
              <em>
                {every === 'day'
                  ? ui.planDay(key)
                  : every === 'week'
                    ? ui.weekday(i + 1)
                    : i === 30
                      ? t('lastDay')
                      : i + 1}
              </em>
            </button>
          );
        })}
      </div>
      <p className="sub hint">
        <span>{t(every === 'day' ? 'dailyNote' : 'hindsight')}</span>
        <span>
          {t('moves', {
            v:
              view.movesPerYear < 1
                ? view.movesPerYear
                : Math.round(view.movesPerYear),
          })}
        </span>
      </p>
    </section>
  );
}

function Years({ view }: { view: StrategyView }) {
  const years = yearsOf(view.line, view.dates);
  const values = years.map(({ value }) => value);
  const high = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const scale = 130 / (high - low || 1);
  const zero = 28 + high * scale;

  return (
    <div className="bars">
      {years.map(({ year, value }) => {
        const tall = Math.max(2, Math.abs(value) * scale);
        const up = value >= 0;
        return (
          <div key={year}>
            <i
              style={{
                top: up ? zero - tall : zero,
                height: tall,
                background: `var(--${up ? 'up' : 'down'}-mark)`,
              }}
            />
            <span
              className={toneOf(value)}
              style={{ top: up ? zero - tall - 24 : zero + tall + 2 }}
            >
              {pct(value, 1)}
            </span>
            <em>{year}</em>
          </div>
        );
      })}
    </div>
  );
}

function History({ view }: { view: StrategyView }) {
  const ui = useUi();
  return (
    <ul className="hist">
      {view.months.map(({ month, holdings, value }) => (
        <li key={month}>
          <span>{ui.month(month)}</span>
          <Stack holdings={holdings} />
          <span className="r">
            <Pct value={value} digits={1} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Rules({ view }: { view: StrategyView }) {
  const ui = useUi();
  const { t } = ui;
  const { now, name } = view;
  if (view.fixed)
    return (
      <>
        <p className="b">{t('holdRule')}</p>
        <div className="fit">
          <HoldingRows holdings={now.holdings} />
        </div>
      </>
    );

  const rule = (step: 1 | 2 | 3) => t(`r_${name}${step}` as Word);
  return (
    <div className="flow">
      <div>
        <h3>
          {t('signal')} · {t('basis', { d: ui.day(now.date) })}
        </h3>
        <div className="box on">
          <p>{rule(1)}</p>
          <div className="scores">
            {view.birds.map((bird) => {
              const jobs = bird.name === UNEMPLOYMENT;
              return (
                <span key={bird.name}>
                  <b>{jobs ? t('ue') : bird.name}</b>{' '}
                  <span className={jobs ? '' : toneOf(bird.score)}>
                    {signed(bird.score, ui.unit(bird.measure))}
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      </div>
      <Arrow />
      <div>
        <h3>{t('picks')}</h3>
        <div className={`box ${now.mode === 'defense' ? '' : 'on'}`}>
          <p>{t('offense')}</p>
          <span className="sub">{rule(2)}</span>
        </div>
        <div className={`box ${now.mode === 'offense' ? '' : 'on'}`}>
          <p>{t('defense')}</p>
          <span className="sub">{rule(3)}</span>
        </div>
      </div>
      <Arrow />
      <div>
        <h3>{t('buys')}</h3>
        <HoldingRows holdings={now.holdings} />
      </div>
    </div>
  );
}

const panels = { byYear: Years, history: History, rules: Rules };

export function StrategyScreen({
  view,
  detail,
}: {
  view: StrategyView;
  detail: Detail;
}) {
  const ui = useUi();
  const { t } = ui;
  const { name, fixed } = view;
  const maker = makerOf(name);
  // Fixed weights have no months to tell apart
  const tabs = (['byYear', 'history', 'rules'] as const).filter(
    (tab) => !fixed || tab !== 'history',
  );

  return (
    <>
      <header className="title">
        <BackButton />
        <Tile name={name} />
        <div>
          <h1>{ui.label(name)}</h1>
          <p className="sub">
            {ui.about(name)}
            {maker && <span className="maker">{maker}</span>}
          </p>
        </div>
        <HeartButton name={name} />
        <div className="when">
          <span className="sub">{t('next', { d: ui.day(view.next) })}</span>
          {!fixed && <PlanButton />}
        </div>
      </header>
      <Chart view={view} />
      {!fixed && <DayPanel view={view} />}
      <section className="panel">
        <Tabs.Root defaultValue={tabs.includes(detail) ? detail : 'byYear'}>
          <Tabs.List className="pills">
            {tabs.map((tab) => (
              <Tabs.Tab key={tab} value={tab}>
                {t(tab)}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          {tabs.map((tab) => {
            const Panel = panels[tab];
            return (
              <Fragment key={tab}>
                <Tabs.Panel value={tab}>
                  <Panel view={view} />
                </Tabs.Panel>
              </Fragment>
            );
          })}
        </Tabs.Root>
      </section>
    </>
  );
}
