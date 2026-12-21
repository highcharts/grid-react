/**
 * Grid React integration.
 * Copyright (c) 2025, Highsoft
 *
 * A valid license is required for using this software.
 * See highcharts.com/license
 *
 */

import { useEffect, RefObject, useRef } from 'react';

/**
 * Interface describing the shape of a Grid instance returned by Grid.grid()
 */
export interface GridInstance<TOptions> {
    destroy(): void;
    update(options: TOptions, redraw?: boolean, oneToOne?: boolean): void;
}

/**
 * Interface describing the shape of the Grid class/object
 * This allows grid-shared-react to work with any Grid implementation
 * (e.g., @highcharts/grid-lite or @highcharts/grid-pro) without
 * directly depending on their types.
 */
export interface GridType<TOptions> {
    grid(
        container: HTMLDivElement,
        options?: TOptions,
        async?: boolean
    ): GridInstance<TOptions> | Promise<GridInstance<TOptions>>;
}

export interface UseGridOptions<TOptions> {
    containerRef: RefObject<HTMLDivElement | null>;
    options?: TOptions;
    Grid: GridType<TOptions>;
    callback?: (grid: GridInstance<TOptions>) => void;
}

export function useGrid<TOptions>({
    containerRef,
    options,
    Grid,
    callback
}: UseGridOptions<TOptions>) {
    const currGridRef = useRef<GridInstance<TOptions> | null>(null);
    const callbackRef = useRef(callback);
    const pendingOptionsRef = useRef<TOptions | undefined>(void 0);
    const initStartedRef = useRef(false);

    // StrictMode runs effects twice: mount → cleanup → mount.
    // This ref tracks if cleanup ran while async init was in-flight.
    // The second mount resets it to false, allowing the init to complete
    // and commit. Without this, the grid would be destroyed immediately
    // after creation due to the cleanup setting this flag.
    const destroyOnInitRef = useRef(false);

    // Latest options, read by init without making it an effect dependency.
    const optionsRef = useRef(options);

    // Keep callback and options refs in sync
    callbackRef.current = callback;
    optionsRef.current = options;

    // Effect for initialization - only depends on container and Grid.
    // Options changes go through the update effect below; recreating the
    // grid on them would lose sorting, filtering and scroll position (#37).
    useEffect(() => {
        const container = containerRef.current;
        if (!container) {
            return;
        }

        // StrictMode cleanup runs before re-mount;
        // allow init to complete if re-mounted.
        destroyOnInitRef.current = false;

        const destroyGrid = () => {
            destroyOnInitRef.current = true;
            if (currGridRef.current) {
                currGridRef.current.destroy();
                currGridRef.current = null;
            }
        };

        // Prevent double initialization. Still return destroyGrid so the
        // StrictMode remount keeps a destroy handler.
        if (initStartedRef.current || currGridRef.current) {
            return destroyGrid;
        }
        initStartedRef.current = true;

        const initGrid = async () => {
            try {
                // Use pending options if available
                // (from rapid updates during init)
                const initOptions = pendingOptionsRef.current ??
                    optionsRef.current;
                pendingOptionsRef.current = void 0;

                const grid = await Grid.grid(container, initOptions, true);

                if (destroyOnInitRef.current) {
                    // Component unmounted while initializing -
                    // destroy immediately
                    grid.destroy();
                    return;
                }

                currGridRef.current = grid;

                // Apply pending options that came in
                // while we were initializing
                if (pendingOptionsRef.current !== void 0) {
                    grid.update(pendingOptionsRef.current, true, true);
                    pendingOptionsRef.current = void 0;
                }

                callbackRef.current?.(grid);
            } catch (error) {
                // Re-throw unless we've been cleaned up (component unmounted)
                if (!destroyOnInitRef.current) {
                    throw error;
                }
            } finally {
                initStartedRef.current = false;
            }
        };

        initGrid();

        return destroyGrid;
    }, [containerRef, Grid]);

    // Effect for options updates - separate from init
    useEffect(() => {
        if (options === void 0) {
            return;
        }

        if (currGridRef.current) {
            // Declarative React options replace the previous
            // snapshot (oneToOne).
            currGridRef.current.update(options, true, true);
        } else {
            // Grid still initializing, queue the update
            pendingOptionsRef.current = options;
        }
    }, [options]);

    return currGridRef;
}
