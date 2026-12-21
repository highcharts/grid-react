/**
 * Grid React integration.
 * Copyright (c) 2025, Highsoft
 *
 * A valid license is required for using this software.
 * See highcharts.com/license
 *
 */

function isPlainObject(value: unknown): value is Record<string, unknown> {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const proto = Object.getPrototypeOf(value);

    return proto === Object.prototype || proto === null;
}

/**
 * Structural equality for Grid options. Arrays and plain objects are compared
 * by content; everything else (functions, class instances such as a
 * DataTable, dates) by reference, so changing one of those still counts as
 * a change.
 */
export function optionsEqual(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) {
        return true;
    }

    if (Array.isArray(a)) {
        return Array.isArray(b) &&
            a.length === b.length &&
            a.every((item, i) => optionsEqual(item, b[i]));
    }

    if (isPlainObject(a) && isPlainObject(b)) {
        const keys = Object.keys(a);

        return keys.length === Object.keys(b).length &&
            keys.every((key) => (
                Object.prototype.hasOwnProperty.call(b, key) &&
                optionsEqual(a[key], b[key])
            ));
    }

    return false;
}
