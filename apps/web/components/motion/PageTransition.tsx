import { ViewTransition, type ReactNode } from 'react';

/** Wrap each page.tsx (not a layout: layouts persist, so enter/exit never
 *  fire there). Every <Link> navigation then fades/lifts the old page out and
 *  rises the new one in; see .page-enter / .page-exit in globals.css. */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-enter" exit="page-exit" default="none">
      {children}
    </ViewTransition>
  );
}
