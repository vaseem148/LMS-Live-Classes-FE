import type { Browser } from 'puppeteer-core';

export function launch(args?: string[]): Promise<Browser>;
export function sleep(ms: number): Promise<void>;
