// Shared class strings so every page uses the same controls.

const focus =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const btn = `inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[10px] text-[15px] font-medium no-underline hover:no-underline cursor-pointer transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 ${focus}`;

/** The one green action on a screen */
export const btnPrimary = `${btn} bg-accent text-bg hover:bg-[#9aeea1]`;

/** Everything else */
export const btnSecondary = `${btn} border border-line text-text hover:bg-chip`;

export const btnDanger = `${btn} border border-[rgba(229,72,77,0.4)] text-danger hover:bg-[rgba(229,72,77,0.08)]`;

export const inputCls = `block w-full mt-2 h-10 px-3 rounded-lg border border-line bg-[rgba(232,238,245,0.03)] text-text placeholder:text-faint transition-colors duration-150 hover:border-[rgba(232,238,245,0.2)] focus-visible:outline-2 focus-visible:outline-accent focus-visible:border-transparent`;

export const labelCls = "text-[13px] text-muted";

export const cardCls = "bg-card border border-line rounded-2xl p-6";

export const navLinkCls = `no-underline hover:no-underline text-sm text-muted hover:text-text px-2 py-2 rounded-md transition-colors duration-150 ${focus}`;
