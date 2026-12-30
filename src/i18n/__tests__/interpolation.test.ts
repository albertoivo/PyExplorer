import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const SRC_DIR = path.resolve(__dirname, '../..');
const PT_DIR = path.resolve(__dirname, '../locales/pt');

function listSources(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return entry.name === '__tests__' ? [] : listSources(full);
        return /\.tsx?$/.test(entry.name) ? [full] : [];
    });
}

function flatten(obj: Record<string, unknown>, prefix = ''): [string, string][] {
    return Object.entries(obj).flatMap(([key, value]): [string, string][] =>
        value && typeof value === 'object'
            ? flatten(value as Record<string, unknown>, `${prefix}${key}.`)
            : [[`${prefix}${key}`, String(value)]]
    );
}

/** Texto completo da chamada t(...), a partir do parêntese de abertura */
function readCall(source: string, start: number): string {
    let depth = 0;
    let end = start;
    do {
        if (source[end] === '(') depth++;
        if (source[end] === ')') depth--;
        end++;
    } while (depth > 0 && end < source.length);
    return source.slice(start, end);
}

describe('i18n interpolation', () => {
    it('passes every variable that the translated text uses, so no {{variable}} reaches the screen', () => {
        const texts = new Map<string, string[]>();
        for (const file of fs.readdirSync(PT_DIR)) {
            for (const [key, value] of flatten(JSON.parse(fs.readFileSync(path.join(PT_DIR, file), 'utf8')))) {
                texts.set(key, [...(texts.get(key) ?? []), value]);
            }
        }

        const problems: string[] = [];
        for (const file of listSources(SRC_DIR)) {
            const source = fs.readFileSync(file, 'utf8');
            for (const match of source.matchAll(/\bt\(\s*(['"])([\w:.]+)\1/g)) {
                const call = readCall(source, match.index + 1);
                const passed = call.replace(/(['"`])(?:(?!\1).)*\1/g, '');
                for (const text of texts.get(match[2].split(':').pop()!) ?? []) {
                    for (const [, name] of text.matchAll(/{{(\w+)}}/g)) {
                        if (!new RegExp(`\\b${name}\\b`).test(passed)) {
                            problems.push(`${path.relative(SRC_DIR, file)}: ${match[2]} precisa de {{${name}}}`);
                        }
                    }
                }
            }
        }

        expect(problems).toEqual([]);
    });
});
