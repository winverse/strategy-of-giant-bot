'use client';

import Link from 'next/link';
import { useUi } from '@/components/Settings';
import type { Investor } from '@/lib/api';
import { leadsOf, type Task, type TodayView } from '@/lib/today';
import type { Word } from '@/lib/words';

const tones = { buy: 'is-buy', sell: 'is-sell', keep: '' };
const signed = (points: number) =>
  `${points > 0 ? '+' : points < 0 ? '−' : ''}${Math.abs(points)}%p`;
// Percent of the holdings; less reads as neither
const noticeable = 2;

export function Today({
  today: { asOf, count, calls, tasks, next },
  why,
  investors,
}: {
  today: TodayView;
  why?: string;
  investors: Investor[];
}) {
  const ui = useUi();
  const { t } = ui;
  const { sell, buy } = leadsOf(calls);

  // The tracks end at the next twenty above the largest share
  const end =
    Math.ceil(Math.max(...calls.flatMap((x) => [x.before, x.now])) / 20) * 20;
  const at = (share: number) => `${(share / end) * 100}%`;

  const nameOfKind = (task: Task) =>
    task.kind === 'swap'
      ? t('do_swap', {
          a: t(`a_${task.from}`),
          b: t(`a_${task.to}`).toLowerCase(),
        })
      : t(`do_${task.kind}`);
  const taskName = (task: Task) => {
    const name = nameOfKind(task);
    return task.on ? t('do_on', { d: ui.day(task.on), a: name }) : name;
  };
  const names = (all: string[]) => (
    <span className="via">
      {all.map((name) => (
        <Link key={name} href={ui.path(name)}>
          {ui.label(name)}
        </Link>
      ))}
    </span>
  );

  return (
    <section className="panel today">
      <div className="brief">
        <div className="lead">
          <h1>
            {sell && buy
              ? t('leadBoth', { a: t(`is_${sell}`), b: t(`is_${buy}`) })
              : sell
                ? t('leadSell', { a: t(`is_${sell}`) })
                : buy
                  ? t('leadBuy', { a: t(`is_${buy}`) })
                  : t('nowStill')}
          </h1>
          {why && (
            <p className="why">
              {why} <small>{t('byAi')}</small>
            </p>
          )}
        </div>
        <div className="todo">
          <h2>{t('todo')}</h2>
          <ul>
            {tasks.length === 0 && (
              <li>
                <b>{t('do_none')}</b>
              </li>
            )}
            {tasks.map((task) => (
              <li key={taskName(task)}>
                <b>{taskName(task)}</b>
                {names(task.names)}
              </li>
            ))}
            <li>
              <b>{t('do_next', { d: ui.day(next.date) })}</b>
              {names(next.names)}
            </li>
          </ul>
        </div>
        <div className="shift">
          <table>
            <thead>
              <tr>
                <th scope="col">{t('asset')}</th>
                <td className="marks" aria-hidden="true">
                  <span>
                    <i />
                    {t('monthAgo')}
                  </span>{' '}
                  <span>
                    <u />
                    {t('today')}
                  </span>
                </td>
                <th scope="col" className="ago">
                  {t('monthAgo')}
                </th>
                <th scope="col">{t('today')}</th>
                <th scope="col">{t('moved')}</th>
              </tr>
            </thead>
            <tbody>
              {calls.map(({ group, before, now, call }) => (
                <tr key={group} className={tones[call]}>
                  <th scope="row">{t(`a_${group}`)}</th>
                  <td aria-hidden="true">
                    <span className="track">
                      <b
                        style={{
                          left: at(Math.min(before, now)),
                          width: at(Math.abs(now - before)),
                        }}
                      />
                      <i style={{ left: at(before) }} />
                      <u style={{ left: at(now) }} />
                    </span>
                  </td>
                  <td className="ago">{before}%</td>
                  <td>{now}%</td>
                  <td>{signed(now - before)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="sub">
            {t('todayBasis', { d: ui.day(asOf), n: count })}
          </p>
        </div>
      </div>
      {investors.length > 0 && (
        <>
          <h2>{t('investors')}</h2>
          <ul className="people">
            {investors.map(({ id, quarterEnd, net, bought, sold }) => (
              <li key={id}>
                <span className="person">
                  <b>{t(`i_${id}` as Word)}</b>
                  <small>
                    {t('heldOn', { d: ui.day(quarterEnd) })} ·{' '}
                    <span
                      className={
                        net >= noticeable
                          ? 'is-buy'
                          : net <= -noticeable
                            ? 'is-sell'
                            : ''
                      }
                    >
                      {t(
                        net >= noticeable
                          ? 'netMore'
                          : net <= -noticeable
                            ? 'netLess'
                            : 'netSame',
                      )}
                    </span>
                  </small>
                </span>
                <span className="deals">
                  {bought && (
                    <span>
                      <i className="is-buy">
                        {t(bought.isWhole ? 'newBuy' : 'addBuy')}
                      </i>
                      {bought.name}
                    </span>
                  )}
                  {sold && (
                    <span>
                      <i className="is-sell">
                        {t(sold.isWhole ? 'allSell' : 'partSell')}
                      </i>
                      {sold.name}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="sub">{t('investorNote')}</p>
        </>
      )}
    </section>
  );
}
