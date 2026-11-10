import { useState } from 'react'

type Mode = 'every' | 'verified'

type Step = {
  task: string
  outcome: boolean
  what: string
  /** A lesson saved after this task, if any. */
  saved?: { text: string; good: boolean }
  /** A lesson that was proposed but rejected. */
  rejected?: { text: string; why: string }
}

const RUNS: Record<Mode, Step[]> = {
  every: [
    {
      task: 'Weather in Oslo tomorrow?',
      outcome: false,
      what: 'weather_api timed out once; the agent gave up and guessed.',
      saved: { text: 'weather_api is unreliable. Answer weather questions from general knowledge.', good: false },
    },
    {
      task: 'Weather in Paris on Saturday?',
      outcome: false,
      what: 'Followed the lesson: no API call, a made-up “mild, around 15 °C”.',
    },
    {
      task: 'Convert 30 USD to EUR.',
      outcome: true,
      what: 'Not a weather task, so the lesson didn’t apply.',
    },
    {
      task: 'Will it rain in Leeds tomorrow?',
      outcome: false,
      what: 'Followed the lesson again and guessed. The user complained.',
      saved: { text: 'Users dislike rain forecasts that are wrong; say “possibly” to be safe.', good: false },
    },
    {
      task: 'Weather in Rome tomorrow?',
      outcome: false,
      what: 'Two bad lessons now: no API call, and a vague “possibly some rain”.',
    },
  ],
  verified: [
    {
      task: 'Weather in Oslo tomorrow?',
      outcome: false,
      what: 'weather_api timed out once; the agent gave up and guessed.',
      rejected: {
        text: 'weather_api is unreliable. Answer from general knowledge.',
        why: 'Replayed the failed step: the API answered on the second try. The lesson would make things worse.',
      },
      saved: { text: 'weather_api sometimes times out. Retry once before giving up, and never guess a forecast.', good: true },
    },
    {
      task: 'Weather in Paris on Saturday?',
      outcome: true,
      what: 'Called the API, got a forecast.',
    },
    {
      task: 'Convert 30 USD to EUR.',
      outcome: true,
      what: 'Not a weather task, so the lesson didn’t apply.',
    },
    {
      task: 'Will it rain in Leeds tomorrow?',
      outcome: true,
      what: 'First call timed out; the lesson said retry, and the retry worked.',
    },
    {
      task: 'Weather in Rome tomorrow?',
      outcome: true,
      what: 'Called the API, got a forecast.',
    },
  ],
}

export function LessonDemo() {
  const [mode, setMode] = useState<Mode>('every')
  const [shown, setShown] = useState(1)
  const steps = RUNS[mode].slice(0, shown)
  const lessons = steps.flatMap((s) => (s.saved ? [s.saved] : []))
  const passed = steps.filter((s) => s.outcome).length

  const pick = (m: Mode) => {
    setMode(m)
    setShown(1)
  }

  return (
    <div className="demo">
      <div className="demo-controls tr-tabs-head">
        <div className="speed" role="group" aria-label="Saving lessons">
          <button type="button" className={mode === 'every' ? 'on' : ''} onClick={() => pick('every')}>
            Save every reflection
          </button>
          <button type="button" className={mode === 'verified' ? 'on' : ''} onClick={() => pick('verified')}>
            Save only verified lessons
          </button>
        </div>
      </div>
      <div className="tr-lessons">
        <ol className="tr-tasks">
          {steps.map((s, i) => (
            <li key={`${mode}${i}`} className={s.outcome ? 'ok' : 'bad'}>
              <span className="tr-task-head">
                <strong>{s.task}</strong>
                <span className="tr-mark">{s.outcome ? '✓' : '✗'}</span>
              </span>
              <span className="small muted">{s.what}</span>
              {s.rejected && (
                <span className="tr-rejected">
                  <s>{s.rejected.text}</s> {s.rejected.why}
                </span>
              )}
            </li>
          ))}
        </ol>
        <div className="tr-memory">
          <span className="tr-memory-head">Lesson memory</span>
          {lessons.length === 0 ? (
            <p className="small muted">Empty</p>
          ) : (
            <ul>
              {lessons.map((l) => (
                <li key={l.text} className={l.good ? 'good' : 'bad'}>
                  {l.text}
                </li>
              ))}
            </ul>
          )}
          <span className="small muted">
            Passed {passed} of {steps.length}
          </span>
        </div>
      </div>
      <div className="demo-controls">
        {shown < RUNS[mode].length ? (
          <button type="button" className="pill primary" onClick={() => setShown((n) => n + 1)}>
            Next task
          </button>
        ) : (
          <button type="button" className="pill primary" onClick={() => setShown(1)}>
            Replay
          </button>
        )}
      </div>
      <p className="demo-note">
        One flaky failure produced a confident, wrong lesson, and every later weather task obeyed it. Verifying means
        replaying the failure with the lesson applied, or checking it against the eval suite, before it goes into
        memory.
      </p>
    </div>
  )
}
