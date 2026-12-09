import { useState } from 'react'

const CONTEXT = ['The', 'invoice', 'is', 'due']
const DRAFT = ['on', 'the', 'first', 'Monday']
/** What the large model would have produced at each position. */
const TARGET = ['on', 'the', 'first', 'of']
const ACCEPTED = DRAFT.findIndex((t, i) => t !== TARGET[i])

const STEPS = [
  {
    title: 'Start',
    note: 'The large model has produced four tokens so far. Normally, each next token would need one full pass of the large model.',
  },
  {
    title: 'Draft',
    note: 'A small, fast model guesses the next four tokens, one after another. Each guess costs a small fraction of a large-model pass.',
  },
  {
    title: 'Verify',
    note: 'The large model checks all four guesses in a single pass, the way prefill reads a prompt: for each position it computes what it would have chosen.',
  },
  {
    title: 'Accept',
    note: `The first ${ACCEPTED} guesses match and are kept. At the first mismatch the large model’s own token replaces the draft, and everything after it is thrown away. Four tokens from one large-model pass, and exactly the text the large model would have written alone.`,
  },
]

export function SpeculativeDemo() {
  const [step, setStep] = useState(0)
  const s = STEPS[step]
  const bigPasses = step >= 2 ? 1 : 0
  const gained = step === 3 ? ACCEPTED + 1 : 0

  return (
    <div className="demo">
      <div className="demo-controls ts-tabs-head">
        <div className="speed" role="group" aria-label="Step">
          {STEPS.map((x, i) => (
            <button key={x.title} type="button" className={step === i ? 'on' : ''} onClick={() => setStep(i)}>
              {i + 1}. {x.title}
            </button>
          ))}
        </div>
        <button type="button" className="pill primary" onClick={() => setStep((v) => (v + 1) % STEPS.length)}>
          {step === STEPS.length - 1 ? 'Again' : 'Next'}
        </button>
      </div>

      <div className="ts-spec">
        <div className="ts-spec-row">
          <span className="ts-spec-label">Text so far</span>
          <div className="ts-spec-toks">
            {CONTEXT.map((t, i) => (
              <span key={i} className="ts-tok ts-tok-prompt">
                {t}
              </span>
            ))}
            {step === 3 &&
              TARGET.slice(0, ACCEPTED + 1).map((t, i) => (
                <span key={`n${i}`} className={`ts-tok ${i < ACCEPTED ? 'ts-tok-out' : 'ts-spec-fix'}`}>
                  {t}
                </span>
              ))}
          </div>
        </div>
        <div className={`ts-spec-row ${step >= 1 ? '' : 'ts-spec-off'}`}>
          <span className="ts-spec-label">
            Small model drafts
            <em>4 cheap passes</em>
          </span>
          <div className="ts-spec-toks">
            {DRAFT.map((t, i) => (
              <span
                key={i}
                className={`ts-tok ts-spec-draft ${step >= 3 ? (i < ACCEPTED ? 'ok' : i === ACCEPTED ? 'bad' : 'dropped') : ''}`}
              >
                {step >= 1 ? t : '?'}
              </span>
            ))}
          </div>
        </div>
        <div className={`ts-spec-row ${step >= 2 ? '' : 'ts-spec-off'}`}>
          <span className="ts-spec-label">
            Large model checks
            <em>1 pass, all positions</em>
          </span>
          <div className="ts-spec-toks">
            {TARGET.map((t, i) => (
              <span key={i} className={`ts-tok ts-spec-check ${step >= 2 ? (i < ACCEPTED ? 'ok' : i === ACCEPTED ? 'bad' : '') : ''}`}>
                {step >= 2 ? (i <= ACCEPTED ? (i < ACCEPTED ? `${t} ✓` : `${t} ✗`) : '—') : '?'}
              </span>
            ))}
          </div>
        </div>
      </div>

      <dl className="ts-stats ts-stats-2">
        <div>
          <dt>Large-model passes</dt>
          <dd>{bigPasses}</dd>
        </div>
        <div>
          <dt>Tokens gained</dt>
          <dd>{gained}</dd>
        </div>
      </dl>

      <p className="demo-note">
        {s.note} How much it helps depends on how often the draft is right: easy, predictable text speeds up most.
      </p>
    </div>
  )
}
