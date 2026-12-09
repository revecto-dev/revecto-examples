import Mustache from "mustache";

/** The fill's budgets: output length in UTF-16 code units, and token visits with every section iteration counted. */
export interface FillLimits {
  maxOutputLength: number;
  maxSteps: number;
}

export type FillResult = { ok: true; html: string } | { ok: false; kind: "invalid" | "too_large" | "too_complex"; error: string };

class BudgetExceeded extends Error {
  readonly kind: "too_large" | "too_complex";

  constructor(kind: "too_large" | "too_complex") {
    super(kind === "too_large" ? "output exceeds maximum size" : "template exceeds render budget");
    this.kind = kind;
  }
}

type RenderTokensArgs = Parameters<Mustache.Writer["renderTokens"]>;
type ValueArgs = Parameters<Mustache.Writer["escapedValue"]>;

// Output is the concatenation of leaf values (text, escaped and raw variables), so counting leaves
// bounds the final length without counting nested section buffers twice. Counting token visits per
// renderTokens call bounds loops that emit nothing, such as nested sections over empty bodies.
class BoundedWriter extends Mustache.Writer {
  #length = 0;
  #steps = 0;
  #limits: FillLimits;

  constructor(limits: FillLimits) {
    super();
    this.#limits = limits;
  }

  #emit(value: string): string {
    if (typeof value === "string") {
      this.#length += value.length;
      if (this.#length > this.#limits.maxOutputLength) throw new BudgetExceeded("too_large");
    }
    return value;
  }

  override renderTokens(...args: RenderTokensArgs): string {
    this.#steps += args[0].length + 1;
    if (this.#steps > this.#limits.maxSteps) throw new BudgetExceeded("too_complex");
    return super.renderTokens(...args);
  }

  override rawValue(token: string[]): string {
    return this.#emit(super.rawValue(token));
  }

  override escapedValue(...args: ValueArgs): string {
    return this.#emit(super.escapedValue(...args));
  }

  override unescapedValue(token: string[], context: Mustache.Context): string {
    return this.#emit(super.unescapedValue(token, context));
  }
}

/**
 * Fills `html` with `data` the way Revecto fills a template: Mustache with `{{x}}` HTML-escaped and
 * `{{{x}}}` raw, no partials. Gives the filled HTML, or the kind of failure: `invalid` for a template
 * error, `too_large` or `too_complex` when `limits` is exceeded.
 */
export function interpolate(html: string, data: Record<string, unknown>, limits: FillLimits): FillResult {
  const writer = new BoundedWriter(limits);
  try {
    return { ok: true, html: writer.render(html, data) };
  } catch (error) {
    if (error instanceof BudgetExceeded) return { ok: false, kind: error.kind, error: error.message };
    return { ok: false, kind: "invalid", error: error instanceof Error ? error.message : String(error) };
  }
}
