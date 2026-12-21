import { render, waitFor, fireEvent } from '@testing-library/react';
import {
    useRef,
    useState,
    type ComponentType
} from 'react';
import { describe, it, expect, vi } from 'vitest';
import { GridProps, GridRefHandle } from '../src/components/BaseGrid';
import { GridInstance } from '../src/hooks/useGrid';
import { Data } from '../src/components/options/data/Data';

/**
 * Creates a standard test suite for a Grid component.
 * Use this to avoid duplicating tests between
 * grid-lite-react and grid-pro-react.
 */
export function createGridTests<
    TOptions,
    TComponentProps extends Record<string, unknown> = Record<string, never>
>(
    name: string,
    GridComponent: ComponentType<GridProps<TOptions> & TComponentProps>,
    testOptions: TOptions,
    updatedOptions: TOptions,
    componentProps?: TComponentProps
) {

    describe(name, () => {
        it('renders a container div and initializes grid', async () => {
            let gridInstance: GridInstance<TOptions> | null = null;

            const onGridReady = (grid: GridInstance<TOptions>) => {
                gridInstance = grid;
            };

            const { container } = render(
                <GridComponent
                    {...(componentProps as TComponentProps)}
                    options={testOptions}
                    callback={onGridReady}
                />
            );

            expect(container.firstChild).toBeInstanceOf(HTMLDivElement);

            await waitFor(() => {
                expect(gridInstance).not.toBeNull();
            });
        });

        it('provides grid instance via gridRef prop', async () => {
            let gridRef: React.RefObject<GridRefHandle<TOptions> | null>;
            let initialized = false;

            function TestComponent() {
                gridRef = useRef<GridRefHandle<TOptions>>(null);
                return (
                    <GridComponent
                        {...(componentProps as TComponentProps)}
                        options={testOptions}
                        gridRef={gridRef}
                        callback={() => { initialized = true; }}
                    />
                );
            }

            render(<TestComponent />);

            await waitFor(() => {
                expect(initialized).toBe(true);
                expect(gridRef.current?.grid).toBeDefined();
            });
        });

        it('calls callback when grid is initialized', async () => {
            const callback = vi.fn();
            render(
                <GridComponent
                    {...(componentProps as TComponentProps)}
                    options={testOptions}
                    callback={callback}
                />
            );

            await waitFor(() => {
                expect(callback).toHaveBeenCalled();
            });
        });

        it('updates grid when options change', async () => {
            let gridInstance: GridInstance<TOptions> | null = null;

            function TestComponent() {
                const [opts, setOpts] = useState(testOptions);

                const onGridReady = (grid: GridInstance<TOptions>) => {
                    gridInstance = grid;
                };

                return (
                    <>
                        <GridComponent
                            {...(componentProps as TComponentProps)}
                            options={opts}
                            callback={onGridReady}
                        />
                        <button
                            data-testid="update-options"
                            onClick={() => setOpts(updatedOptions)}
                        >
                            Update
                        </button>
                    </>
                );
            }

            const { getByTestId, container } = render(<TestComponent />);

            // Wait for initial grid creation
            await waitFor(() => {
                expect(gridInstance).not.toBeNull();
            });

            // Trigger options change
            fireEvent.click(getByTestId('update-options'));

            // Wait for the grid to update with new data
            await waitFor(() => {
                const cells = container.querySelectorAll('td[data-value]');
                const values = Array.from(cells).map(c => c.getAttribute('data-value'));
                expect(values).toContain('Charlie');
            });
        });

        it('calls destroy() on unmount', async () => {
            let destroySpy: ReturnType<typeof vi.fn> | null = null;

            const onGridReady = (grid: GridInstance<TOptions>) => {
                destroySpy = vi.spyOn(grid, 'destroy');
            };

            const { unmount } = render(
                <GridComponent
                    {...(componentProps as TComponentProps)}
                    options={testOptions}
                    callback={onGridReady}
                />
            );

            // Wait for grid to initialize
            await waitFor(() => {
                expect(destroySpy).not.toBeNull();
            });

            // Unmount and verify destroy was called
            unmount();

            expect(destroySpy).toHaveBeenCalledTimes(1);
        });

        // https://github.com/highcharts/grid-react/issues/37
        it('keeps the grid when the parent re-renders with <Data> children', async () => {
            const createdGrids: GridInstance<TOptions>[] = [];
            const onGridReady = (grid: GridInstance<TOptions>) => {
                createdGrids.push(grid);
            };

            function TestComponent() {
                const [, setCount] = useState(0);

                return (
                    <>
                        <GridComponent
                            {...(componentProps as TComponentProps)}
                            callback={onGridReady}
                        >
                            <Data
                                columns={{
                                    name: ['Alice', 'Bob'],
                                    age: [30, 25]
                                }}
                            />
                        </GridComponent>
                        <button
                            data-testid="rerender"
                            onClick={() => setCount((c) => c + 1)}
                        >
                            Re-render
                        </button>
                    </>
                );
            }

            const { getByTestId, container } = render(<TestComponent />);

            await waitFor(() => {
                expect(createdGrids).toHaveLength(1);
            });

            const grid = createdGrids[0]!;
            const destroySpy = vi.spyOn(grid, 'destroy');
            const firstNames = () => Array.from(
                container.querySelectorAll('td[data-column-id="name"]')
            ).map((cell) => cell.textContent);

            await (grid as unknown as {
                setSorting(sortings: Array<{
                    columnId: string;
                    order: 'asc' | 'desc';
                }>): Promise<void>;
            }).setSorting([{ columnId: 'name', order: 'desc' }]);

            await waitFor(() => {
                expect(firstNames()).toEqual(['Bob', 'Alice']);
            });

            fireEvent.click(getByTestId('rerender'));

            // Give a (wrongly) recreated grid time to finish async init.
            await new Promise((resolve) => setTimeout(resolve, 100));

            expect(destroySpy).not.toHaveBeenCalled();
            expect(createdGrids).toHaveLength(1);
            expect(firstNames()).toEqual(['Bob', 'Alice']);
        });

    });
}
