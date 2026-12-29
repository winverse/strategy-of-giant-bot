'use client';

import { Dialog } from '@base-ui/react/dialog';
import { Toolbar } from '@base-ui/react/toolbar';
import { type ReactNode, type RefObject, useCallback, useState } from 'react';
import { buttonVariants } from '@/components/Button';
import { Icon, type IconName } from '@/components/Icon';
import { ControlsContext, type ViewControls } from './controls';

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
    <Toolbar.Button
      className={buttonVariants()}
      onClick={onClick}
      aria-label={text ? undefined : label}
      title={label}
      disabled={disabled}
    >
      <Icon name={icon} />
      {text && <span>{text}</span>}
    </Toolbar.Button>
  );
}

// The enlarged view of one chart: the whole screen on a phone, a large centred
// panel from tablet up. Esc, the close button or a press outside closes it and
// focus goes back to the control that opened it. The chart inside registers its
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
  const [controls, setControls] = useState<ViewControls | null>(null);
  const register = useCallback(
    (next: ViewControls | null) => setControls(() => next),
    [],
  );

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 bg-backdrop transition-opacity duration-120 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0" />
        {/* Fades only: a scale or slide would change the size the chart measures */}
        <Dialog.Popup
          finalFocus={returnFocus}
          className="fixed inset-0 m-auto flex h-dvh w-screen flex-col overflow-hidden bg-panel text-ink transition-opacity duration-120 ease-out data-ending-style:opacity-0 data-starting-style:opacity-0 md:h-[min(860px,calc(100dvh-48px))] md:w-[min(1240px,calc(100vw-48px))] md:rounded-xl md:shadow-sheet"
        >
          <header className="flex flex-wrap items-center gap-2 px-4 pt-3 pb-3 md:px-6 md:pt-5">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-17 font-bold tracking-tight md:text-20">
                {title}
              </Dialog.Title>
              <Dialog.Description className="text-13 text-sub">
                {hint ?? '휠이나 두 손가락으로 확대·축소, 끌어서 옮겨 보세요'}
              </Dialog.Description>
            </div>
            <Toolbar.Root aria-label="차트 보기 조절" className="flex gap-1.5">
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
              <Tool icon="close" label="닫기" onClick={onClose} />
            </Toolbar.Root>
          </header>
          <ControlsContext.Provider value={register}>
            <div className="relative min-h-0 flex-1 px-2 pb-3 md:px-5 md:pb-5">
              {children}
            </div>
          </ControlsContext.Provider>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
