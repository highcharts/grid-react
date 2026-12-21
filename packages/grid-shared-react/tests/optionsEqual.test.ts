import { describe, it, expect } from 'vitest';
import { optionsEqual } from '../src/utils/optionsEqual';

describe('optionsEqual', () => {
    it('compares plain objects and arrays by content', () => {
        expect(optionsEqual(
            { data: { columns: { name: ['Alice', 'Bob'] } }, a: 1 },
            { a: 1, data: { columns: { name: ['Alice', 'Bob'] } } }
        )).toBe(true);
    });

    it('detects changed, added and removed values', () => {
        expect(optionsEqual({ a: [1, 2] }, { a: [1, 3] })).toBe(false);
        expect(optionsEqual({ a: [1, 2] }, { a: [1, 2, 3] })).toBe(false);
        expect(optionsEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
        expect(optionsEqual({ a: void 0 }, { b: void 0 })).toBe(false);
        expect(optionsEqual({ a: [] }, { a: {} })).toBe(false);
    });

    it('compares functions and class instances by reference', () => {
        class Table {
            rows = 1;
        }
        const formatter = () => 'x';
        const table = new Table();

        expect(optionsEqual({ formatter }, { formatter })).toBe(true);
        expect(optionsEqual({ formatter }, { formatter: () => 'x' })).toBe(false);
        expect(optionsEqual({ table }, { table })).toBe(true);
        expect(optionsEqual({ table }, { table: new Table() })).toBe(false);
    });

    it('treats NaN as equal to itself', () => {
        expect(optionsEqual({ a: [NaN] }, { a: [NaN] })).toBe(true);
    });
});
