export type SplitType = "chars" | "words" | "lines";
export type SplitParts = {
    chars: HTMLElement[];
    words: HTMLElement[];
    lines: HTMLElement[];
};
export type SplitOptions = {
    type?: string;
    mask?: boolean;
    onSplit?(parts: SplitParts): void;
};
export type Split = SplitParts & {
    revert(): void;
};
export declare function splitText(target: Element | string, options?: SplitOptions): Split;
export declare function flapText(target: Element | string, text: string): void;
export declare function playTextMotion(target: Element | string): void;
export declare function resetTextMotion(target: Element | string): void;
export declare function initTextMotion(): () => void;
