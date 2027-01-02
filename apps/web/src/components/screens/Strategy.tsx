'use client';

import { Tabs } from '@base-ui/react/tabs';
import { Fragment, useState } from 'react';
import { Chips } from '@/components/Choice';
import { Arrow } from '@/components/icons';
import {
  Credit,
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
import {
  baseOf,
  daysBeforePublished,
  isKorea,
  type Measure,
  MIX,
  makerOf,
  RISK,
  UNEMPLOYMENT,
} from '@/lib/strategies';
import { pct, share, toneOf } from '@/lib/ui';
import type { StrategyView } from '@/lib/views';
import type { Word } from '@/lib/words';

export type Detail = 'byYear' | 'history' | 'rules';

function Chart({ view }: { view: StrategyView }) {
  const ui = useUi();
  const { t } = ui;
  const [period, setPeriod] = useState<Period>('p1y');
  const [compared, setCompared] = useState<string[]>(view.peers);
  const [read, setRead] = useState<number | null>(null);
  const { dates, line, name } = view;
  const from = startOf(dates, period);
  const total = returnOf(line, from);
  const last = dates[dates.length - 1];
  const early = Math.max(0, daysBeforePublished(name, dates) - from);
  const placeOf = (other: string) =>
    view.peers.includes(other) ? 2 : other === MIX ? 1 : 0;
  const others = view.others
    .map((x) => ({ ...x, total: returnOf(x.line, from) }))
    // Its own two, the benchmark, then the best
    .sort((a, b) => placeOf(b.name) - placeOf(a.name) || b.total - a.total);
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
            {view.pricesTo && (
              <p className="sub">{t('won', { d: ui.day(view.pricesTo) })}</p>
            )}
            <Credit />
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

// Percent a broker in Korea takes of each purchase and sale of US ETFs
const fee = 0.1;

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
  const chosen = bars.findIndex(({ key }) => key === plan);
  // The later of two equal days, as the plan itself is chosen
  const best = values.lastIndexOf(Math.max(...values));
  const worst = values.indexOf(Math.min(...values));
  const marks = [
    { mark: 'chosen', at: chosen },
    ...(bars.length > 1
      ? ([
          { mark: 'best', at: best },
          { mark: 'worst', at: worst },
        ] as const)
      : []),
  ] as const;
  // Over its bar only where no earlier one is near; the line above has them all
  const named: number[] = [];
  for (const { at } of marks)
    if (named.every((other) => Math.abs(other - at) >= 7)) named.push(at);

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
      {bars.length > 1 && (
        <p className="daykey">
          {marks.map(
            ({ mark, at }) =>
              bars[at] &&
              // Said once, as the highest or lowest, when it is that too
              !(mark === 'chosen' && (at === best || at === worst)) && (
                <span key={mark}>
                  <i className={mark} />
                  {t(`day_${mark}`)}
                  {mark !== 'chosen' &&
                    at === chosen &&
                    ` · ${t('day_chosen')}`}{' '}
                  <b>
                    {ui.planDay(bars[at].key)} {pct(bars[at].value, 1)}
                  </b>
                </span>
              ),
          )}
        </p>
      )}
      <div className={`days n${bars.length}`}>
        {bars.map(({ key, value }, i) => {
          const tall = (Math.abs(value) / span) * 120;
          const text = `${ui.planDay(key)} ${pct(value, 1)}`;
          return (
            <button
              key={key}
              type="button"
              className={
                bars.length < 2
                  ? undefined
                  : i === best
                    ? 'best'
                    : i === worst
                      ? 'worst'
                      : undefined
              }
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
              {(bars.length < 6 || named.includes(i)) && (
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
        <span>
          {t('fees', {
            r: fee,
            v: ((view.tradedPerYear * fee) / 100).toFixed(1),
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

// What buying in Korea changes
const withGoods = ['HAA', 'GTAA', 'AW'];
function KoreaNote({ view: { name, fixed, joins } }: { view: StrategyView }) {
  const ui = useUi();
  const { t } = ui;
  const notes: Word[] = [
    ...(fixed ? [] : (['krRule'] as const)),
    'krHedge',
    ...(withGoods.includes(baseOf(name)) ? (['krGoods'] as const) : []),
  ];
  return (
    <div className="sub" style={{ marginTop: 16 }}>
      {notes.map((note) => (
        <p key={note}>{t(note)}</p>
      ))}
      {joins.map((join) => (
        <p key={join.name}>
          {ui.about(join.name)}:{' '}
          {t('krJoin', {
            d: ui.day(join.date, true),
            b: ui.about(join.before),
          })}
        </p>
      ))}
    </div>
  );
}

function Rules({ view }: { view: StrategyView }) {
  const ui = useUi();
  const { t } = ui;
  const { now, name } = view;
  if (view.fixed)
    return (
      <>
        <p className="b">
          {t(
            isKorea(name)
              ? 'krHold'
              : view.plan === 'never'
                ? 'onlyRule'
                : 'holdRule',
          )}
        </p>
        <div className="fit">
          <HoldingRows holdings={now.holdings} />
        </div>
      </>
    );

  return (
    <>
      <RuleFlow view={view} />
      {view.own && (
        <ul className="sub limits">
          {(['ownAi', 'ownAim', 'ownMiss', 'ownTax', 'ownFit'] as const).map(
            (note) => (
              <li key={note}>{t(note)}</li>
            ),
          )}
        </ul>
      )}
    </>
  );
}

// From the signal to what is bought. An arrow, or a step's name, moves on: the
// step gets the frame, and the way taken so far stays drawn
function RuleFlow({ view }: { view: StrategyView }) {
  const ui = useUi();
  const { t } = ui;
  const { now } = view;
  const [step, setStep] = useState(0);
  const name = baseOf(view.name);
  const rule = (key: string) => t(key as Word);
  const stateOf = (at: number, taken = true) =>
    !taken || at > step ? '' : at === step ? 'on' : 'done';
  const lit = view.branches.map(({ share }) => share > 0.01);
  const stepName = (at: number, word: Word, note?: string) => (
    <h3>
      <button
        type="button"
        aria-current={step === at ? 'step' : undefined}
        onClick={() => setStep(at)}
      >
        <i>{at + 1}</i>
        {t(word)}
        {note && <span>{note}</span>}
      </button>
    </h3>
  );
  const chip = (
    option: { name: string; score: number | null; measure: Measure },
    picked = false,
  ) => {
    const jobs = option.name === UNEMPLOYMENT;
    const risk = option.name === RISK;
    const plain =
      jobs || option.measure === 'risk' || option.measure === 'wins';
    return (
      <span key={option.name} className={picked ? 'picked' : undefined}>
        <b>{jobs ? t('ue') : risk ? t('downside') : option.name}</b>
        {option.score !== null && (
          <span className={plain ? '' : toneOf(option.score)}>
            {ui.score(option.score, option.measure)}
          </span>
        )}
      </span>
    );
  };

  return (
    <div className="flow">
      <div className="step">
        {stepName(0, 'signal', t('basis', { d: ui.day(now.date) }))}
        <div className={`box ${stateOf(0)}`}>
          <p>{rule(`r_${name}1`)}</p>
          <div className="scores">{view.birds.map((bird) => chip(bird))}</div>
        </div>
      </div>
      <Way
        to={t('picks')}
        next={step === 0}
        lit={lit.map((x) => x && step >= 1)}
        onPress={() => setStep(1)}
      />
      <div className="step">
        {stepName(1, 'picks')}
        <div className="forks">
          {view.branches.map(({ group, share: part, options }, i) => (
            <div key={group} className={`box ${stateOf(1, lit[i])}`}>
              <div className="row between">
                <span className="sub">{rule(`w_${name}${i + 2}`)}</span>
                <b className={lit[i] ? '' : 'sub'}>
                  {t(group)} {share(part)}
                </b>
              </div>
              <p>{rule(`r_${name}${i + 2}`)}</p>
              {options.length > 1 && (
                <div className="scores">
                  {options.map((option) => chip(option, option.picked))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <Way
        merge
        to={t('buys')}
        next={step === 1}
        lit={lit.map((x) => x && step >= 2)}
        onPress={() => setStep(2)}
      />
      <div className="step">
        {stepName(2, 'buys')}
        <div className={`box ${stateOf(2)}`}>
          <HoldingRows holdings={now.holdings} />
        </div>
      </div>
    </div>
  );
}

// The lines between two steps, one for each branch, and the arrow to press
function Way({
  to,
  next,
  lit,
  merge,
  onPress,
}: {
  to: string;
  next: boolean;
  lit: boolean[];
  merge?: boolean;
  onPress: () => void;
}) {
  const { t } = useUi();
  const ways = [25, 75].map((y, i) => ({
    y,
    lit: lit[i],
    d: merge ? `M0 ${y}H50V50H100` : `M0 50H50V${y}H100`,
  }));
  return (
    <div className={`way ${lit.some(Boolean) ? 'lit' : ''}`}>
      <div>
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* The lit one on top of the part they share */}
          {ways
            .toSorted((a, b) => Number(a.lit) - Number(b.lit))
            .map((way) => (
              <path
                key={way.y}
                d={way.d}
                className={way.lit ? 'lit' : undefined}
                vectorEffect="non-scaling-stroke"
              />
            ))}
        </svg>
        <button
          type="button"
          className={next ? 'next' : undefined}
          aria-label={t('nextStep', { n: to })}
          onClick={onPress}
        >
          <Arrow />
        </button>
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
          <span className="sub">
            {view.plan === 'never'
              ? t('neverTrades')
              : t(isKorea(name) ? 'nextBasis' : 'next', {
                  d: ui.day(view.next),
                })}
          </span>
          {!fixed && <PlanButton />}
        </div>
      </header>
      <Chart view={view} />
      {!fixed && <DayPanel view={view} />}
      <section className="panel">
        <Tabs.Root
          defaultValue={tabs.includes(detail) ? detail : 'byYear'}
          onValueChange={(tab) =>
            window.history.replaceState(
              null,
              '',
              `${ui.path(name)}${tab === 'byYear' ? '' : `/${tab}`}`,
            )
          }
        >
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
                  {tab === 'rules' && isKorea(name) && (
                    <KoreaNote view={view} />
                  )}
                </Tabs.Panel>
              </Fragment>
            );
          })}
        </Tabs.Root>
      </section>
    </>
  );
}
