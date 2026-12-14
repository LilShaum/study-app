/** A renderer draws one figure spec into `root` and wires its own controls. */
export type FigureRenderer = (root: HTMLElement, spec: Record<string, unknown>, opts?: { onResult?: (ok: boolean, detail?: unknown) => void }) => void;
export declare const RENDER: Record<'system' | 'loop' | 'model' | 'simulate' | 'process' | 'cycle' | 'narrow' | 'linked' | 'mechanism' | 'spectrum' | 'trace', FigureRenderer>;
