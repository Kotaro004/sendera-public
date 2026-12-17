// Modo oscuro (v0.7.0): 'sendera.theme' en localStorage ('light' |
// 'dark'). Sin preferencia guardada se sigue la del sistema
// (prefers-color-scheme). El tema se aplica con data-theme en <html>;
// public/index.html lleva el mismo cálculo en línea para aplicarlo
// antes del primer pintado y no ver un destello en claro.

export type Theme = 'light' | 'dark';

const KEY = 'sendera.theme';

/** Decisión pura (testeable): lo guardado manda; si no, el sistema. */
export function pickTheme(saved: string | null, prefersDark: boolean): Theme {
  if (saved === 'dark' || saved === 'light') return saved;
  return prefersDark ? 'dark' : 'light';
}

export function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    const prefersDark =
      typeof window !== 'undefined' &&
      !!window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return pickTheme(saved, prefersDark);
  } catch {
    return 'light';
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#141a21' : '#ffffff');
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* almacenamiento no disponible */
  }
}

/* Expansión de dominio: al cambiar de tema, el nuevo se revela con un
   círculo que crece desde el botón hasta cubrir la pantalla, con un
   anillo luminoso de barrera en el borde. Técnica: View Transitions
   API con clip-path circular sobre la captura nueva (styles.css,
   ::view-transition-new(root)) y un anillo DOM sincronizado. Sin
   soporte, overlay circular del color del tema nuevo que se expande
   y luego se funde. Con prefers-reduced-motion, cambio instantáneo. */

export const DOMAIN_MS = 800;

/* Curva del frente: nace suave en el botón sin quedarse clavada,
   alcanza su velocidad máxima hacia el primer tercio y frena en una
   cola larga hasta asentarse. La anterior (0.7, 0, 0.3, 1) casi no
   se movía el primer 30 % y luego pegaba un acelerón: se sentía
   antinatural. Esta es una cubic-bezier(0.35, 0.3, 0.25, 1). */
const EASE = { x1: 0.35, y1: 0.3, x2: 0.25, y2: 1 };

/** Progreso del frente en t (0..1) según la curva (decisión pura). */
export function domainProgress(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const { x1, y1, x2, y2 } = EASE;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const u = (lo + hi) / 2;
    const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u ** 2 * x2 + u ** 3;
    if (x < t) lo = u;
    else hi = u;
  }
  const u = (lo + hi) / 2;
  return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u ** 2 * y2 + u ** 3;
}

let expanding = false;

/** Radio hasta la esquina más lejana desde el origen (decisión pura). */
export function domainRadius(x: number, y: number, w: number, h: number): number {
  return Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
}

function reducedMotion(): boolean {
  return !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Anillo de barrera: borde brillante que viaja con el frente circular. */
function spawnRing(x: number, y: number, r: number, next: Theme, vt = false): HTMLElement {
  const ring = document.createElement('div');
  ring.className = vt ? 'domain-ring domain-ring-vt' : 'domain-ring';
  ring.dataset.to = next;
  ring.setAttribute('aria-hidden', 'true');
  // Círculo de diámetro 2r centrado exactamente en el botón: su
  // centro es el origen, así escala desde ahí sin depender de
  // transform-origin en pseudo-elementos.
  const d = r * 2;
  ring.style.width = `${d}px`;
  ring.style.height = `${d}px`;
  ring.style.left = `${x - r}px`;
  ring.style.top = `${y - r}px`;
  document.body.appendChild(ring);
  return ring;
}

/**
 * Cambia al tema `next` expandiendo un dominio desde (x, y).
 * `commit` aplica el tema de verdad (data-theme + estado React) y debe
 * ser síncrono para que la captura de la view transition ya lo lleve.
 */
export function expandDomainTheme(next: Theme, x: number, y: number, commit: () => void): void {
  if (expanding || reducedMotion()) {
    if (!expanding) commit();
    return;
  }
  expanding = true;
  const root = document.documentElement;
  const r = domainRadius(x, y, window.innerWidth, window.innerHeight);
  root.style.setProperty('--domain-x', `${x}px`);
  root.style.setProperty('--domain-y', `${y}px`);
  root.style.setProperty('--domain-r', `${r}px`);
  root.dataset.domainTo = next;

  const done = () => {
    expanding = false;
    delete root.dataset.domainTo;
  };

  const start = (document as Document & {
    startViewTransition?: (cb: () => void | Promise<void>) => {
      finished: Promise<void>;
      ready: Promise<void>;
    };
  }).startViewTransition?.bind(document);

  if (start) {
    const ring = spawnRing(x, y, r, next, true);
    const transition = start(async () => {
      commit();
      // Dar tiempo a React a pintar el estado nuevo antes de la
      // captura (rAF puede no disparar durante la actualización).
      await new Promise((r) => setTimeout(r, 30));
    });
    // Animación explícita con WAAPI y las coordenadas exactas del
    // botón, sin depender de variables CSS en los pseudo-elementos
    // de la view transition (si no heredan, el círculo caía al
    // fallback 50% y parecía nacer del centro). El frente y el
    // anillo comparten los mismos fotogramas muestreados de
    // domainProgress, así viajan sincronizados al píxel; el borde y
    // el resplandor del anillo se compensan (divididos por la
    // escala) para que su grosor visible sea constante y no nazca
    // invisible ni acabe grueso.
    const glow = next === 'dark' ? '255, 77, 106' : '255, 210, 31';
    const steps = 25;
    const clipFrames: Keyframe[] = [];
    const ringFrames: Keyframe[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const p = domainProgress(t);
      clipFrames.push({
        offset: t,
        clipPath: `circle(${(r * p).toFixed(1)}px at ${x}px ${y}px)`,
      });
      const s = Math.max(p, 0.0001);
      const fade = t < 0.78 ? 1 : Math.max(0, 1 - ((t - 0.78) / 0.22) ** 2);
      ringFrames.push({
        offset: t,
        transform: `scale(${s.toFixed(4)})`,
        borderWidth: `${Math.min(48, 3 / s).toFixed(1)}px`,
        boxShadow:
          `0 0 ${Math.min(220, 20 / s).toFixed(0)}px ${Math.min(60, 4 / s).toFixed(0)}px rgba(${glow}, .6), ` +
          `inset 0 0 ${Math.min(220, 20 / s).toFixed(0)}px ${Math.min(60, 4 / s).toFixed(0)}px rgba(${glow}, .32)`,
        opacity: fade,
      });
    }
    transition.ready.then(() => {
      const timing: KeyframeAnimationOptions = {
        duration: DOMAIN_MS,
        easing: 'linear',
        fill: 'both',
      };
      document.documentElement.animate(clipFrames, {
        ...timing,
        pseudoElement: '::view-transition-new(root)',
      } as KeyframeAnimationOptions);
      document.documentElement.animate(ringFrames, {
        ...timing,
        pseudoElement: '::view-transition-new(domain-ring)',
      } as KeyframeAnimationOptions);
    }).catch(() => {});
    transition.finished
      .catch(() => {})
      .finally(() => { ring.remove(); done(); });
    return;
  }

  // Fallback sin View Transitions: disco del color de fondo del tema
  // nuevo que se expande desde el botón; al cubrir, se aplica el tema
  // y el disco se funde. El contenido nuevo no se ve dentro del
  // círculo, pero el gesto de expansión se mantiene.
  const disc = spawnRing(x, y, r, next);
  disc.classList.add('domain-disc');
  window.setTimeout(() => {
    commit();
    disc.classList.add('domain-disc-fade');
    window.setTimeout(() => { disc.remove(); done(); }, 180);
  }, DOMAIN_MS * 0.9);
}
