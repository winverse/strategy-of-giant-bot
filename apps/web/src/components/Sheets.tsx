'use client';

import { Dialog } from '@base-ui/react/dialog';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useState, useTransition } from 'react';
import { Choice } from '@/components/Choice';
import { Close } from '@/components/icons';
import { Names, Tile } from '@/components/parts';
import { useSettings, useUi } from '@/components/Settings';
import { Face, GoogleButton } from '@/components/Watch';
import {
  chooseLanguage,
  choosePlan,
  chooseUpdown,
  deleteAccount,
  signOut,
} from '@/lib/actions';
import type { Every, On } from '@/lib/api';
import { etfNames, etfs } from '@/lib/etfs';
import { bare } from '@/lib/back';
import {
  baseOf,
  isKorea,
  koreaNames,
  makerOf,
  strategyNames,
} from '@/lib/strategies';
import type { Lang } from '@/lib/ui';
import { type Word, words } from '@/lib/words';

function CloseButton() {
  const { t } = useUi();
  return (
    <Dialog.Close className="icon" aria-label={t('close')}>
      <Close />
    </Dialog.Close>
  );
}

function Head({ children }: { children: ReactNode }) {
  return (
    <div className="row between">
      <Dialog.Title className="h2">{children}</Dialog.Title>
      <CloseButton />
    </div>
  );
}

// Everything one may type for it, in both languages
const known = [...strategyNames, ...koreaNames, ...etfNames].map((name) => {
  const own: Record<string, readonly string[]> = words;
  const text = [
    name,
    ...(own[`s_${baseOf(name)}`] ?? []),
    ...(own[`n_${baseOf(name)}`] ?? []),
    makerOf(name) ?? '',
    ...((etfs as Record<string, readonly string[]>)[name]?.slice(1) ?? []),
  ];
  return { name, text: text.join(' ').toLowerCase() };
});

function SearchSheet() {
  const { open } = useSettings();
  const ui = useUi();
  const [query, setQuery] = useState('');
  const found = known
    .filter(
      ({ name, text }) =>
        text.includes(query.trim().toLowerCase()) &&
        (ui.lang === 'ko' || !isKorea(name)),
    )
    .slice(0, 8);

  return (
    <>
      <Dialog.Title className="sr">{ui.t('search')}</Dialog.Title>
      <div className="row">
        <input
          type="search"
          placeholder={ui.t('searchHint')}
          aria-label={ui.t('searchHint')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <CloseButton />
      </div>
      <ul>
        {found.map(({ name }) => (
          <li key={name}>
            <Link
              className="item"
              href={ui.path(name)}
              onClick={() => open(null)}
            >
              <Tile name={name} />
              <Names name={name} />
            </Link>
          </li>
        ))}
        {!found.length && (
          <li className="sub" style={{ padding: '20px 4px' }}>
            {ui.t('noResult')}
          </li>
        )}
      </ul>
    </>
  );
}

const colours = [
  ['red', 'redUp', '#f04452', '#3182f6'],
  ['green', 'greenUp', '#12a366', '#f04452'],
] as const;

function SettingsSheet() {
  const { lang, updown } = useSettings();
  const { t } = useUi();
  const pathname = usePathname();
  const [, start] = useTransition();
  const speak = (picked: Lang) =>
    start(async () => {
      await chooseLanguage(picked);
      // The whole page, as its language is in <html>
      window.location.assign(bare(pathname));
    });

  return (
    <>
      <Head>{t('settings')}</Head>
      <div className="opt">
        <p className="b">{t('language')}</p>
        <Choice
          label={t('language')}
          value={lang}
          options={[
            ['ko', '한국어'],
            ['en', 'English'],
          ]}
          onChange={speak}
        />
      </div>
      <div className="opt">
        <p className="b">{t('colours')}</p>
        <Choice
          className="set"
          label={t('colours')}
          value={updown}
          options={colours.map(
            ([key, word, up, down]) =>
              [
                key,
                <span key={key} className="contents">
                  {t(word as Word)}
                  <svg viewBox="0 0 52 24" aria-hidden="true">
                    <path d="M8 4v16M22 8v14" stroke={up} strokeWidth="7" />
                    <path d="M36 2v14M48 8v14" stroke={down} strokeWidth="7" />
                  </svg>
                </span>,
              ] as const,
          )}
          onChange={(picked) => start(() => chooseUpdown(lang, picked))}
        />
      </div>
    </>
  );
}

// The plan one picks shows at once; the screens behind follow when loaded
export const usePlanChoice = () => {
  const { plan } = useSettings();
  const [picked, setPicked] = useState(plan);
  const [pending, start] = useTransition();
  const choose = (every: Every, on: On) => {
    setPicked({ every, on });
    start(() => choosePlan(every, on));
  };

  return { plan: pending ? picked : plan, choose, pending };
};

export function EveryChoice() {
  const { t } = useUi();
  const { plan, choose } = usePlanChoice();
  return (
    <Choice
      label={t('rebalance')}
      value={plan.every}
      options={[
        ['month', t('everyMonth')],
        ['week', t('everyWeek')],
        ['day', t('everyDay')],
      ]}
      onChange={(every: Every) => choose(every, 'best')}
    />
  );
}

function PlanSheet() {
  const ui = useUi();
  const { t } = ui;
  const { plan, choose } = usePlanChoice();
  const { every, on } = plan;
  const days = Array.from(
    { length: every === 'week' ? 5 : 31 },
    (_, i) => i + 1,
  );

  return (
    <>
      <Head>{t('rebalance')}</Head>
      <div className="opt">
        <EveryChoice />
      </div>
      {every !== 'day' && (
        <div className="opt">
          <button
            type="button"
            className="bestday"
            aria-pressed={on === 'best'}
            onClick={() => choose(every, 'best')}
          >
            <b>{t('bestDay')}</b>
            <span className="sub">{t('bestEach')}</span>
          </button>
          <Choice
            className={`dates ${every}`}
            label={t('rebalance')}
            value={on === 'best' ? null : String(on)}
            options={days.map(
              (day) =>
                [
                  String(day),
                  every === 'week'
                    ? ui.weekday(day)
                    : day === 31
                      ? t('lastDay')
                      : day,
                ] as const,
            )}
            onChange={(day) => choose(every, Number(day))}
          />
        </div>
      )}
      <p className="sub note">
        {t('planScope')}
        <br />
        {t(every === 'day' ? 'dailyNote' : 'hindsight')}
      </p>
    </>
  );
}

function LoginSheet() {
  const { loginFailed } = useSettings();
  const { t } = useUi();
  return (
    <>
      <Head>{t('login')}</Head>
      {loginFailed ? (
        <p className="ask" role="alert">
          {t('loginFailed')}
        </p>
      ) : (
        <p className="ask">{t('loginWhy')}</p>
      )}
      <GoogleButton />
      <p className="sub note">{t('loginNote')}</p>
    </>
  );
}

function AccountSheet() {
  const { user, open } = useSettings();
  const { t } = useUi();
  const [step, setStep] = useState<'start' | 'sure' | 'failed'>('start');
  const [leaving, start] = useTransition();
  // Signed out in another tab
  if (!user) return <LoginSheet />;

  const leave = () =>
    start(async () => {
      await signOut();
      open(null);
    });
  const remove = () =>
    start(async () => {
      const result = await deleteAccount(user.email);
      if (result === 'deleted') open(null);
      else setStep(result === 'failed' ? 'failed' : 'start');
    });

  return (
    <>
      <Head>{t('account')}</Head>
      <div className="row me">
        <Face name={user.name} />
        <span className="names">
          <b>{user.name}</b>
          <span>{user.email}</span>
        </span>
      </div>
      {step !== 'start' && (
        <p className="ask" role="alert">
          {t(step === 'failed' ? 'deleteFailed' : 'deleteAsk')}
        </p>
      )}
      {/* A second press on delete account lands on cancel */}
      <div className="pair">
        <button
          type="button"
          className="plain"
          onClick={() => setStep(step === 'start' ? 'sure' : 'start')}
        >
          {t(step === 'start' ? 'deleteAccount' : 'cancel')}
        </button>
        <button
          type="button"
          className={step === 'start' ? 'plain' : 'main-button'}
          disabled={leaving}
          onClick={step === 'start' ? leave : remove}
        >
          {t(step === 'start' ? 'logout' : 'deleteDo')}
        </button>
      </div>
    </>
  );
}

const sheets = {
  search: SearchSheet,
  settings: SettingsSheet,
  plan: PlanSheet,
  login: LoginSheet,
  account: AccountSheet,
};

export function Sheets() {
  const { sheet, open } = useSettings();

  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.key !== '/' || target?.closest('input,[role=dialog]')) return;
      event.preventDefault();
      open('search');
    };
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, [open]);

  const Content = sheet && sheets[sheet];
  return (
    <Dialog.Root
      open={sheet !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen) open(null);
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="backdrop" />
        <Dialog.Popup className={`sheet ${sheet === 'search' ? 'full' : ''}`}>
          {Content && <Content />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
