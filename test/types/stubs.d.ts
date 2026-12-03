// Minimal typings used ONLY for type-checking inside the build sandbox (no npm access there).
declare module 'react' {
  export function useState<T>(init: T | (() => T)): [T, (v: T | ((p: T) => T)) => void];
  export function useEffect(fn: () => void | (() => void), deps?: unknown[]): void;
  export function useLayoutEffect(fn: () => void | (() => void), deps?: unknown[]): void;
  export function useRef<T>(init: T): { current: T };
  export function useRef<T>(init: T | null): { current: T | null };
  export function useMemo<T>(fn: () => T, deps: unknown[]): T;
  export function useSyncExternalStore<T>(sub: (l: () => void) => () => void, get: () => T): T;
  export function memo<T>(c: T): T;
  export const StrictMode: (p: { children?: unknown }) => any;
  export type ReactNode = any;
}
declare module 'react/jsx-runtime' {
  export const jsx: any;
  export const jsxs: any;
  export const Fragment: any;
  export namespace JSX {
    interface Element {}
    interface IntrinsicAttributes { key?: string | number }
    interface IntrinsicElements { [k: string]: any }
  }
}
declare module 'react-dom' {
  export function createPortal(node: unknown, el: Element): any;
}
declare module 'react-dom/client' {
  export function createRoot(el: Element): { render(node: unknown): void };
}
declare module 'socket.io-client' {
  export interface Socket<S = any, C = any> {
    id?: string;
    connected: boolean;
    on<K extends keyof S>(ev: K, fn: S[K]): this;
    on(ev: 'connect' | 'disconnect' | 'connect_error', fn: (...a: any[]) => void): this;
    emit<K extends keyof C>(ev: K, ...args: C[K] extends (...a: infer A) => any ? A : never): this;
  }
  export function io(opts?: Record<string, unknown>): Socket;
}
declare module 'socket.io' {
  export interface Socket<C = any, S = any> {
    id: string;
    on(ev: string, fn: (...a: any[]) => void): this;
    emit(ev: string, ...a: any[]): boolean;
  }
  export class Server<C = any, S = any> {
    constructor(http: unknown, opts?: Record<string, unknown>);
    on(ev: 'connection', fn: (s: Socket<C, S>) => void): this;
  }
}
declare module '*.css';
