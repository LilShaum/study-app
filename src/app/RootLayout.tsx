import { useEffect } from 'react';
import { Link, Outlet, ScrollRestoration, useLocation, useParams } from 'react-router-dom';
import { ThemeEffect } from '@/components/ThemeEffect';
import { Toaster } from '@/components/Toaster';
import { Onboarding } from '@/components/Onboarding';
import { Sprig } from '@/components/Sprig';
import { useCoursesStore } from '@/store/courses';
import { pageName, useProfileStore } from '@/store/profile';

/**
 * What the running head says on the right — where in the work you are.
 *
 * A book's head carries the work on the verso and the chapter on the recto.
 * On a single column both sit on one line, so this resolves the second half
 * from the route: the course you are in, or the name of the apparatus you
 * have opened. Derived rather than published by each route, so a new page
 * cannot forget to set it and leave the head lying.
 */
function useLocationName(): string {
  const { pathname, search } = useLocation();
  const name = useProfileStore((s) => s.name);
  const params = useParams();
  const id = params.id;
  // Select the one string the head shows. Subscribing to the whole courses
  // map re-rendered the shell — and everything under its Outlet — whenever
  // any course anywhere changed. A primitive only changes when this does.
  const title = useCoursesStore((s) => {
    const course = id ? s.courses[id] : undefined;
    return course?.metadata.course_code || course?.metadata.title;
  });

  if (pathname === '/help') return 'Using Arborous';
  if (pathname === '/settings') return 'Settings';
  if (pathname === '/account') return pageName(name);
  if (pathname.startsWith('/shared/')) return 'Shared lecture';
  if (pathname.startsWith('/class/') && params.code) {
    if (/^\/class\/[^/]+\/test$/.test(pathname)) return `${params.code} · Practice test`;
    if (/^\/class\/[^/]+\/practice$/.test(pathname)) return `${params.code} · ${practiceName(search)}`;
    return params.code;
  }
  if (pathname.startsWith('/session/')) return title ?? 'Session';
  if (pathname.includes('/progress')) return title ? `${title} · Progress` : 'Progress';
  if (pathname.includes('/diagrams')) return title ? `${title} · Diagrams` : 'Diagrams';
  if (pathname.endsWith('/glossary')) return title ? `${title} · Glossary` : 'Glossary';
  if (pathname.endsWith('/practice')) return title ? `${title} · ${practiceName(search)}` : practiceName(search);
  if (/^\/study\/[^/]+\/test$/.test(pathname)) return title ? `${title} · Practice test` : 'Practice test';
  if (pathname.endsWith('/set-aside')) return title ? `${title} · Set aside` : 'Set aside';
  if (title) return title;
  return 'The library';
}

/** The Practice page, or the adaptive quiz's setup on it ("?for=adaptive"). */
function practiceName(search: string): string {
  return new URLSearchParams(search).get('for') === 'adaptive' ? 'Adaptive quiz' : 'Practice';
}

/**
 * The browser tab says where you are too, by the course's full title rather
 * than its code: three courses of one class share a code, and a row of tabs
 * all reading "BIOL 365" tells them apart no better than "Arborous" did.
 */
function useTabTitle(here: string): void {
  const { pathname, search } = useLocation();
  const { id } = useParams();
  const title = useCoursesStore((s) => (id ? s.courses[id]?.metadata.title : undefined));
  let name: string | null = here === 'The library' ? null : pathname === '/help' ? 'Help' : here;
  if (title) {
    if (pathname.includes('/progress')) name = `${title} · Progress`;
    else if (pathname.includes('/diagrams')) name = `${title} · Diagrams`;
    else if (pathname.endsWith('/glossary')) name = `${title} · Glossary`;
    else if (pathname.endsWith('/practice')) name = `${title} · ${practiceName(search)}`;
    else if (/^\/study\/[^/]+\/test$/.test(pathname)) name = `${title} · Practice test`;
    else if (pathname.endsWith('/set-aside')) name = `${title} · Set aside`;
    else name = title;
  }
  useEffect(() => {
    document.title = name ? `${name} · Arborous` : 'Arborous';
  }, [name]);
}

export function RootLayout() {
  const here = useLocationName();
  useTabTitle(here);
  const { pathname } = useLocation();
  const name = useProfileStore((s) => s.name);
  // The pages laid out as a spread or with margins on a desktop; head, page
  // and colophon widen together so the rules still line up.
  const inSession = pathname.startsWith('/session/');
  const wide =
    pathname === '/' ||
    pathname === '/help' ||
    inSession ||
    /^\/(study|class)\/[^/]+$/.test(pathname) ||
    /^\/(study|class)\/[^/]+\/(practice|test|progress|glossary|diagrams|set-aside)$/.test(pathname)
      ? ' is-wide'
      : '';

  return (
    <div className="app-shell paper-grain flex min-h-screen flex-col bg-bg">
      {/* A page opened from a link starts at its top; Back returns to where
          you were. Without it the window kept the last page's scroll, so a
          lecture opened from far down the library landed below its tree
          (the owner, 2026-11-10: "i have to scroll up to see the tree"). */}
      <ScrollRestoration />
      <ThemeEffect />
      {/* Behind the phone's clock and signal icons: the page scrolls under
          them in the installed app, so this band keeps it from showing
          through. Zero high where there is no status bar to cover. */}
      <div className="status-bar-cover paper-grain bg-bg" aria-hidden="true" />
      {/* The running head, not a nav bar.
          The page used to sit in an `lg:` rounded, bordered, shadowed box —
          a card on a backdrop, which is a dashboard's anatomy, not a
          printed page's. Here the viewport IS the sheet: the paper runs to
          every edge and the text block is set inside it by its own margins,
          the way a page is trimmed rather than pasted down. */}
      {/* A sitting has its own Back; on a short screen held sideways the
          running head would push the card below the fold. */}
      <header className={`app-header page-block shrink-0${wide}${inSession ? ' hidden wide:block short:hidden' : ''}`}>
        <div className="flex min-h-header items-end justify-between gap-4 pb-2 short:min-h-[2.75rem]">
          {/* shrink-0 and whitespace-nowrap are both load-bearing. Without
              them a long location on the right squeezed this side until the
              wordmark wrapped, leaving a lone "s" on a second line and
              pushing the whole page down. The work's name is fixed
              furniture; it is the location that gives way. */}
          <Link
            to="/"
            className="mark flex shrink-0 items-center gap-2 whitespace-nowrap text-text hover:text-accent"
            aria-label="Arborous, back to the library"
          >
            <Sprig size={20} />
            Arborous
          </Link>
          {/* Capped well short of the full width so it clips before it can
              crowd the wordmark, rather than at the moment they collide. */}
          <span className="mark min-w-0 max-w-[50%] truncate text-text-3">{here}</span>
        </div>
        <div className="rule-oxford" />
      </header>

      {/* With the running head gone on a phone, a sitting keeps itself clear of
          the status bar (the cover above is fixed and opaque). */}
      <main className={`page-block flex-1 ${inSession ? 'session-top pb-8 wide:py-8' : 'py-8'} short:py-4${wide}`}>
        <Outlet />
      </main>

      {/* The colophon closes the page the way a book does, and is where the
          things you set once and forget live. They were in the head, which
          is what made it read as a toolbar.

          The mark here is the whole sprig, not the single leaf it used to
          be. Those are two different devices doing two different jobs: a
          fleuron is a neutral ornament that divides one section from the
          next, which is what it still does mid-page, while a book ends with
          the printer's own device. Using the leaf for both left an
          unexplained mark at the foot of every page. */}
      {/* Not under a card being studied: it made every question page taller
          than a phone, so the card slid up under the clock band even when it
          fitted (the owner, 2026-10-13). Settings is a tap back. */}
      {!pathname.startsWith('/session/') && (
        <footer className={`page-block shrink-0 pb-8 pt-10${wide}`}>
          <div className="mb-5 flex justify-center text-text-3">
            <Sprig size={22} />
          </div>
          <div className="flex items-center justify-center gap-5">
            {/* Two things: the student's own page, named for them, and
                Settings, where Help, the theme, the name, reminders and the
                account live (the owner, 2026-11-25: "It's not okay that
                settings are just openly available"; docs/proposals/settings.md). */}
            <Link to="/account" className="press press-quiet">
              {pageName(name)}
            </Link>
            <Link to="/settings" className="press press-quiet">
              Settings
            </Link>
          </div>
        </footer>
      )}

      {/* Over the page's layer (z-2, index.css .paper-grain > main): left in
          the shell's own (z-1), a toast on a phone, where the page is the
          full width, was drawn under the page's text, and the page took the
          tap meant for its Undo. */}
      <div className="z-30">
        <Toaster />
      </div>
      <Onboarding />
    </div>
  );
}
