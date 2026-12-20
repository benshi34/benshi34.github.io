import { useState } from 'react';
import DATA from '../data/tum-baselines.json';

// Untrained models on the four proxy tasks, on the past-you suite (q1_user_model). Aggregate scores only, no model calls here:
// src/data/tum-baselines.json is written by experiments/2026-12-15/phase_a/export_site.py from report_years.py's years.json
// (value, 95% interval and n per model, score and checkpoint). Rerun both to update this table.
// Per checkpoint: decisions 150 study moments (judge v12); recall 150 questions (full 1 / partial 0.5); simulated chats 18
// (facts graded in the 6 known-answer chats; style 1-10 with a reference shown); reflection 37 questions (judge v2).
// Every model runs in the same search harness (SQL lookups over the local library, up to the question's date): "Sol + SQL" in
// the report; Astra is gpt-6.3-astra + SQL (Codex, medium). The default view pools the checkpoints export_site.py names
// (all four or all seven, never a mix); reflection's pooled value is the "now" checkpoint.
// The Ceiling column is set here, not in the JSON: same decision 63% (a hand-checked sample across the years, 2026-12-19),
// sounds like me 100% (judge v12 rated all 60 real replies 5 of 5, rl/work/cross_judge trust step), recall 0.85 (estimate),
// facts and claims the maximum; voice is the real texts' score (DATA.real, four checkpoints).

const NB = '‑'; // non-breaking hyphen, so a model name breaks only where its header puts the line break

const MODELS = [
  { key: 'astra', short: [`gpt${NB}6.3${NB}`, 'astra'], narrow: 'Astra' },
  { key: 'sol', short: [`gpt${NB}6.1${NB}`, 'sol'], narrow: 'Sol' },
  { key: 'small', short: ['Inkling\u00a02', 'Small'], narrow: 'Small' },
  { key: 'mini', short: ['Inkling\u00a02', 'Mini'], narrow: 'Mini' },
];

const pct = (v) => `${Math.round(100 * v)}`;
const two = (v) => v.toFixed(2);
const one = (v) => v.toFixed(1);
const bare = (s) => s.replace(/^0\./, '.'); // .62 in the narrow interval line

// Each score: how to print it, and whether it carries a % sign.
const FMT = {
  same: { f: pct, unit: '%' },
  voice: { f: pct, unit: '%' },
  recall: { f: two, unit: '' },
  facts: { f: two, unit: '' },
  style: { f: one, unit: '' },
  reflect: { f: pct, unit: '%' },
};

const CEIL = { same: 0.63, voice: 1, recall: 0.85, facts: 1, reflect: 1 };
const ceiling = (key, view) => (key === 'style' ? DATA.real[view] : { v: CEIL[key] });

const COUNT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
};

const CHECKPOINTS = DATA.checkpoints;
const label = (key) => CHECKPOINTS.find((c) => c.key === key).label;
const overList = (keys) => {
  const names = keys.map((k) => (k === 'now' ? 'now' : label(k)));
  return keys.length === CHECKPOINTS.length ? `${names[0]} to ${names[names.length - 2]}, and now` : names.join(', ');
};

function tasks(view) {
  const k = view === 'pooled' ? DATA.pooled_over.length : 1;
  return [
    {
      title: 'Decision moments',
      size: `(n = ${150 * k})`,
      metrics: [
        { key: 'same', name: 'Same decision', scale: '% of moments' },
        { key: 'voice', name: 'Sounds like me', scale: '% rated 4–5 of 5' },
      ],
    },
    {
      title: 'Fact recall',
      size: `(n = ${150 * k})`,
      metrics: [{ key: 'recall', name: 'Score', scale: '0–1, half credit if partly right' }],
    },
    {
      title: 'Simulated conversations',
      size: `(n = ${18 * k})`,
      metrics: [
        { key: 'facts', name: 'Facts right', scale: `0–1, in the ${6 * k} chats with known answers` },
        { key: 'style', name: 'Voice', scale: '1–10' },
      ],
    },
    {
      title: 'Self-reflection',
      size: '(n = 37)',
      metrics: [{ key: 'reflect', name: 'Claims backed by records', scale: '% of claims' }],
    },
  ];
}

function Cell({ c, fmt, best, showCI, ceil, note }) {
  if (!c) {
    return (
      <td className={ceil ? 'tb-none tb-ceil' : 'tb-none'}>
        <span aria-hidden="true">—</span>
        <span className="tb-sr">not scored yet</span>
      </td>
    );
  }
  const shown = fmt.f(c.v);
  const ci = c.lo != null;
  const lo = ci && fmt.f(c.lo);
  const hi = ci && fmt.f(c.hi);
  return (
    <td
      className={ceil ? 'tb-ceil' : shown === best ? 'tb-best' : undefined}
      title={ci ? `95% interval ${lo}–${hi}${fmt.unit}, n = ${c.n}${note || ''}` : undefined}
    >
      {shown}
      {fmt.unit}
      {showCI && ci && (
        <span className="tb-ci-line">
          <span className="tb-long">
            {lo}–<wbr />
            {hi}
          </span>
          <span className="tb-short" aria-hidden="true">
            {bare(lo)}–<wbr />
            {bare(hi)}
          </span>
        </span>
      )}
    </td>
  );
}

export default function TumBaselines() {
  const [view, setView] = useState('pooled');
  const [showCI, setShowCI] = useState(false);
  const pooled = view === 'pooled';
  const cp = CHECKPOINTS.find((c) => c.key === view);
  const T = tasks(view);
  const missing = T.some((t) =>
    t.metrics.some((mt) => !ceiling(mt.key, view) || MODELS.some((m) => !DATA.cells[mt.key][view][m.key])),
  );
  const realNote =
    pooled && DATA.real_pooled_over.length !== DATA.pooled_over.length
      ? ` (${COUNT[DATA.real_pooled_over.length]} checkpoints)`
      : '';
  const views = [{ key: 'pooled', long: 'Pooled', narrow: 'All' }].concat(
    CHECKPOINTS.map((c) => ({ key: c.key, long: c.label, narrow: c.key === 'now' ? 'Now' : `’${c.label.slice(2)}` })),
  );

  return (
    <figure className="tb">
      <figcaption className="tb-head">
        <span className="tb-title">Untrained models on the four tasks</span>
        <span className="tb-sub" aria-live="polite">
          {pooled ? (
            <>
              Pooled over the {COUNT[DATA.pooled_over.length]} checkpoints ({overList(DATA.pooled_over)}).
            </>
          ) : (
            <>
              As of {longDate(cp.date)}. Each checkpoint has its own questions, so compare models within a year, not across
              years.
            </>
          )}{' '}
          Higher is better.
        </span>
      </figcaption>

      <div className="tb-controls">
        <div className="tb-seg" role="group" aria-label="Checkpoint">
          {views.map((v) => (
            <button
              type="button"
              key={v.key}
              aria-pressed={view === v.key}
              aria-label={v.key === 'pooled' ? 'Pooled' : v.long}
              onClick={() => setView(v.key)}
            >
              <span className="tb-long" aria-hidden="true">
                {v.long}
              </span>
              <span className="tb-short" aria-hidden="true">
                {v.narrow}
              </span>
            </button>
          ))}
        </div>
        <label className="tb-toggle">
          <input type="checkbox" checked={showCI} onChange={(e) => setShowCI(e.target.checked)} />
          <span className="tb-switch" aria-hidden="true" />
          95% intervals
        </label>
      </div>

      <table className="tb-table">
        <colgroup>
          <col className="tb-col-label" />
          {MODELS.map((m) => (
            <col key={m.key} />
          ))}
          <col />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Score</th>
            {MODELS.map((m) => (
              <th scope="col" key={m.key}>
                {/* Each name on two lines, split in the same place, so the four headers match. */}
                <span className="tb-long">
                  {m.short[0]}
                  <br />
                  {m.short[1]}
                </span>
                <span className="tb-short" aria-hidden="true">
                  {m.narrow}
                </span>
              </th>
            ))}
            <th scope="col" className="tb-ceil">
              Ceiling
            </th>
          </tr>
        </thead>
        {T.map((t) => (
          <tbody key={t.title}>
            <tr className="tb-group">
              <th scope="rowgroup" colSpan={MODELS.length + 2}>
                {t.title} <span>{t.size}</span>
              </th>
            </tr>
            {t.metrics.map((mt) => {
              const row = DATA.cells[mt.key][view];
              const fmt = FMT[mt.key];
              const shown = MODELS.map((m) => row[m.key] && fmt.f(row[m.key].v)).filter(Boolean);
              const best = shown.length ? shown.reduce((a, b) => (Number(b) > Number(a) ? b : a)) : null;
              return (
                <tr key={mt.key}>
                  <th scope="row">
                    {mt.name}
                    <span>{mt.scale}</span>
                  </th>
                  {MODELS.map((m) => (
                    <Cell key={m.key} c={row[m.key]} fmt={fmt} best={best} showCI={showCI} />
                  ))}
                  <Cell
                    c={ceiling(mt.key, view)}
                    fmt={fmt}
                    showCI={showCI}
                    ceil
                    note={mt.key === 'style' ? realNote : ''}
                  />
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>

      <div className="tb-foot">
        <span>Bold marks the best score in each row. One run each, graded by LLM judges.</span>
        {!pooled && <span>A single year has far fewer items than the pool, so small gaps there are mostly noise.</span>}
        {missing && <span>— means not scored yet.</span>}
      </div>
    </figure>
  );
}
