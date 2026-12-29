'use client';

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { css } from 'styled-system/css';
import { Icon, type IconName } from '@/components/Icon';
import { ControlsContext, type ViewControls } from './controls';

const dialog = css({
  // Phone: the whole screen. Desktop: a large centred panel.
  width: '100vw',
  maxWidth: '100vw',
  height: '100dvh',
  maxHeight: '100dvh',
  margin: '0',
  padding: '0',
  border: 'none',
  bg: 'panel',
  color: 'ink',
  overflow: 'hidden',
  md: {
    width: 'min(1240px, calc(100vw - 48px))',
    height: 'min(860px, calc(100dvh - 48px))',
    margin: 'auto',
    borderRadius: '24px',
    boxShadow: '0 24px 64px rgb(16 20 28 / 0.22)',
  },
  '&::backdrop': { bg: 'rgb(16 20 28 / 0.5)' },
  '&[open]': { display: 'flex', flexDirection: 'column' },
});

const toolButton = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '1',
  minWidth: '44px',
  height: '44px',
  paddingInline: '2.5',
  borderRadius: '12px',
  bg: 'page',
  color: 'ink',
  fontSize: '14px',
  fontWeight: '600',
  transition: 'background 120ms ease-out',
  _hover: { bg: 'line' },
  _disabled: { opacity: '0.4', cursor: 'default' },
});

function Tool({
  icon,
  label,
  text,
  onClick,
  disabled,
}: {
  icon: IconName;
  label: string;
  text?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={toolButton}
      onClick={onClick}
      aria-label={text ? undefined : label}
      title={label}
      disabled={disabled}
    >
      <Icon name={icon} />
      {text && <span>{text}</span>}
    </button>
  );
}

// The enlarged view of one chart. Esc or the close button closes it and focus
// goes back to the control that opened it. The chart inside registers its
// zoom and reset (wheel or pinch zooms, dragging pans).
export function Sheet({
  open,
  onClose,
  title,
  hint,
  returnFocus,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  hint?: string;
  returnFocus: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [controls, setControls] = useState<ViewControls | null>(null);
  const register = useCallback(
    (next: ViewControls | null) => setControls(() => next),
    [],
  );

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (open && !element.open) {
      element.showModal();
      document.documentElement.style.overflow = 'hidden';
    }
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const onDialogClose = () => {
      document.documentElement.style.overflow = '';
      onClose();
      returnFocus.current?.focus();
    };
    element.addEventListener('close', onDialogClose);
    return () => element.removeEventListener('close', onDialogClose);
  }, [onClose, returnFocus]);

  return (
    <dialog ref={ref} className={dialog} aria-label={`${title} 크게 보기`}>
      {open && (
        <>
          <header
            className={css({
              display: 'flex',
              alignItems: 'center',
              gap: '2',
              paddingInline: { base: '4', md: '6' },
              paddingTop: { base: '3', md: '5' },
              paddingBottom: '3',
              flexWrap: 'wrap',
            })}
          >
            <div className={css({ flex: '1', minWidth: '0' })}>
              <h2
                className={css({
                  fontSize: { base: '17px', md: '20px' },
                  fontWeight: '700',
                  letterSpacing: '-0.02em',
                })}
              >
                {title}
              </h2>
              <p className={css({ fontSize: '13px', color: 'sub' })}>
                {hint ?? '휠이나 두 손가락으로 확대·축소, 끌어서 옮겨 보세요'}
              </p>
            </div>
            <div
              className={css({ display: 'flex', gap: '1.5' })}
              role="toolbar"
              aria-label="차트 보기 조절"
            >
              <Tool
                icon="minus"
                label="축소"
                onClick={() => controls?.zoom(1 / 1.5)}
                disabled={!controls}
              />
              <Tool
                icon="plus"
                label="확대"
                onClick={() => controls?.zoom(1.5)}
                disabled={!controls}
              />
              <Tool
                icon="reset"
                label="처음 보기로 되돌리기"
                text="처음으로"
                onClick={() => controls?.reset()}
                disabled={!controls}
              />
              <Tool
                icon="close"
                label="닫기"
                onClick={() => ref.current?.close()}
              />
            </div>
          </header>
          <ControlsContext.Provider value={register}>
            <div
              className={css({
                flex: '1',
                minHeight: '0',
                position: 'relative',
                paddingInline: { base: '2', md: '5' },
                paddingBottom: { base: '3', md: '5' },
              })}
            >
              {children}
            </div>
          </ControlsContext.Provider>
        </>
      )}
    </dialog>
  );
}
