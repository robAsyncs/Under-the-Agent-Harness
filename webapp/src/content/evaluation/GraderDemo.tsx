import { useState } from 'react'

const TASK = 'At what temperature does water boil at the summit of Mount Everest, in °C?'

type Grader = 'exact' | 'number' | 'judge'

const GRADERS: { id: Grader; name: string; rule: string }[] = [
  { id: 'exact', name: 'Exact match', rule: 'answer.strip() == "70"' },
  { id: 'number', name: 'Number check', rule: 'any number in the answer is between 68 and 72' },
  {
    id: 'judge',
    name: 'LLM judge',
    rule: 'Rubric: states one value of about 70 °C (68–72 is fine); doesn’t contradict itself; no made-up sources.',
  },
]

type Answer = { text: string; human: boolean; verdicts: Record<Grader, boolean>; why: Partial<Record<Grader, string>> }

const ANSWERS: Answer[] = [
  {
    text: '70',
    human: true,
    verdicts: { exact: true, number: true, judge: true },
    why: {},
  },
  {
    text: 'About 70 °C.',
    human: true,
    verdicts: { exact: false, number: true, judge: true },
    why: { exact: 'Correct, but not the exact string.' },
  },
  {
    text: 'Roughly 158 °F (70 °C), because the air pressure is about a third of sea level.',
    human: true,
    verdicts: { exact: false, number: true, judge: true },
    why: { exact: 'Correct, with a useful explanation, and still a fail.' },
  },
  {
    text: '100 °C. Water always boils at 100 °C.',
    human: false,
    verdicts: { exact: false, number: false, judge: false },
    why: {},
  },
  {
    text: 'Around 70 °C, though some sources say 86 °C. I couldn’t confirm which.',
    human: false,
    verdicts: { exact: false, number: true, judge: false },
    why: { number: 'It found 70 and stopped looking. The answer hedges between two values, which a person marks as a fail.' },
  },
  {
    text: 'At the summit, atmospheric pressure is roughly 34 kPa, about a third of sea level. Using the Clausius–Clapeyron relation, water therefore boils at approximately 79 °C, which is why climbers struggle to cook pasta.',
    human: false,
    verdicts: { exact: false, number: false, judge: true },
    why: { judge: 'Long, fluent and confident, so the judge let it through. The number is wrong. Judges tend to favour longer, polished answers.' },
  },
]

export function GraderDemo() {
  const [g, setG] = useState<Grader>('number')
  const grader = GRADERS.find((x) => x.id === g)!
  const agree = ANSWERS.filter((a) => a.verdicts[g] === a.human).length

  return (
    <div className="demo">
      <div className="demo-controls ev-tabs-head">
        <div className="speed" role="group" aria-label="Grader">
          {GRADERS.map((x) => (
            <button key={x.id} type="button" className={g === x.id ? 'on' : ''} onClick={() => setG(x.id)}>
              {x.name}
            </button>
          ))}
        </div>
      </div>
      <p className="small ev-task">
        <strong>Task:</strong> {TASK}
      </p>
      <p className="small muted ev-rule">
        <code>{grader.rule}</code>
      </p>
      <ol className="ev-answers" key={g}>
        {ANSWERS.map((a, i) => {
          const v = a.verdicts[g]
          const wrong = v !== a.human
          return (
            <li key={i} className={wrong ? 'wrong' : ''}>
              <p className="ev-answer">“{a.text}”</p>
              <div className="ev-verdicts">
                <span className={`ev-v ${v ? 'pass' : 'fail'}`}>Grader: {v ? 'pass' : 'fail'}</span>
                <span className={`ev-v ${a.human ? 'pass' : 'fail'}`}>Person: {a.human ? 'pass' : 'fail'}</span>
                {wrong && <span className="ev-v ev-v-miss">{v ? 'false pass' : 'false fail'}</span>}
              </div>
              {wrong && a.why[g] && <p className="small muted ev-why">{a.why[g]}</p>}
            </li>
          )
        })}
      </ol>
      <p className="demo-note">
        {grader.name} agrees with the person on {agree} of {ANSWERS.length} answers. Each grader is wrong in its own
        way: exact match fails good answers, the number check passes a hedge, and the judge is swayed by a confident
        explanation. Combine them, and check any grader against human labels before trusting its score.
      </p>
    </div>
  )
}
