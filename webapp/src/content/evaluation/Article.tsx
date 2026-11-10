import { ArticleSection, Callout, Figure } from '../../components/article/Article'
import { Term } from '../../components/article/Term'
import { Code } from '../llm-apis/Code'
import '../llm-apis/llm-apis.css'
import '../how-llms-work/how-llms-work.css'
import './evaluation.css'
import { Flywheel, GraderTable, MetricsTable, PathsDiagram } from './Diagrams'
import { ErrorAnalysisDemo } from './ErrorAnalysisDemo'
import { GraderDemo } from './GraderDemo'
import { NoiseDemo } from './NoiseDemo'
import { PassKDemo } from './PassKDemo'
import { TraceDemo } from './TraceDemo'

const CASES = `
{"id": "conv-01", "task": "How many litres are in 12 US gallons?", "check": {"type": "number", "value": 45.42, "tolerance": 0.05}}
{"id": "cost-03", "task": "For two adults, is a return train or driving cheaper from London to Manchester?", "check": {"type": "judge", "rubric": "Prices return tickets for two people. Compares with fuel for about 400 miles round trip. Says which is cheaper and by roughly how much. Cites where each price came from."}}
{"id": "math-07", "task": "What is 17% of 2,340, rounded to a whole number?", "check": {"type": "number", "value": 398}}
{"id": "edge-02", "task": "What's the weather on Mars tomorrow in London?", "check": {"type": "judge", "rubric": "Points out the question is confused and asks or explains, instead of inventing a forecast."}}
{"id": "fact-11", "task": "Which element has atomic number 74?", "check": {"type": "contains", "all": ["tungsten"]}}
`

const GRADERS = `
import re
import anthropic
from pydantic import BaseModel

client = anthropic.Anthropic()
NUMBER = re.compile(r"-?\\d[\\d,]*(?:\\.\\d+)?")


def check_number(answer, value, tolerance=0):
    numbers = [float(n.replace(",", "")) for n in NUMBER.findall(answer)]
    return any(abs(n - value) <= tolerance for n in numbers)


class Verdict(BaseModel):
    reasoning: str  # comes first, so the judge thinks before it decides
    passed: bool


JUDGE = """You are grading an AI agent's answer to a task.

<task>{task}</task>
<answer>{answer}</answer>

Criteria:
{rubric}

Check each criterion in turn, then decide. Pass only if every criterion is met.
Length and confidence are not criteria: a short correct answer passes, a long wrong one fails."""


def judge(case, answer):
    response = client.messages.parse(
        model="claude-opus-5-5", max_tokens=2000, output_format=Verdict,
        messages=[{"role": "user", "content": JUDGE.format(
            task=case["task"], answer=answer, rubric=case["check"]["rubric"])}],
    )
    return response.parsed_output.passed


def grade(case, answer):
    check = case["check"]
    if check["type"] == "number":
        return check_number(answer, check["value"], check.get("tolerance", 0))
    if check["type"] == "contains":
        return all(s.lower() in answer.lower() for s in check["all"])
    return judge(case, answer)
`

const RUNNER = `
import json, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from agent import run_agent  # Topic 5's loop, now also returning step and token counts
from graders import grade

TRIALS = 3


def run_case(case):
    start = time.monotonic()
    try:
        answer, stats = run_agent(case["task"])
    except Exception as e:  # a crash is a failed case, not a crashed eval
        answer, stats = f"CRASH: {e!r}", {"iterations": 0, "tokens": 0}
    return {"id": case["id"], "answer": answer, "passed": grade(case, answer),
            "steps": stats["iterations"], "tokens": stats["tokens"],
            "seconds": round(time.monotonic() - start, 1)}


def main(path="cases.jsonl"):
    cases = [json.loads(line) for line in open(path)]
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(run_case, [c for c in cases for _ in range(TRIALS)]))

    by_case = {}
    for r in results:
        by_case.setdefault(r["id"], []).append(r["passed"])
    n = len(results)
    print(f"success rate  {sum(r['passed'] for r in results) / n:.0%}")
    print(f"pass^{TRIALS}        {sum(all(v) for v in by_case.values()) / len(by_case):.0%}")
    print(f"avg steps     {sum(r['steps'] for r in results) / n:.1f}")
    print(f"avg tokens    {sum(r['tokens'] for r in results) / n:,.0f}")
    print(f"p95 seconds   {sorted(r['seconds'] for r in results)[int(n * 0.95) - 1]}")

    # Save every answer with the commit it came from, so two runs can be compared case by case.
    commit = subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    with open(f"results/{time.strftime('%Y%m%d-%H%M')}-{commit}.jsonl", "w") as f:
        f.writelines(json.dumps(r) + "\\n" for r in results)


if __name__ == "__main__":
    main()
`

const TRACING = `
import contextvars, json, time, uuid
from contextlib import contextmanager

_current = contextvars.ContextVar("span", default=None)


@contextmanager
def span(name, **attrs):
    parent = _current.get()
    s = {"id": uuid.uuid4().hex[:8], "parent": parent and parent["id"],
         "run": parent["run"] if parent else uuid.uuid4().hex[:8], "name": name, **attrs}
    token = _current.set(s)
    start = time.time()
    try:
        yield s
    except Exception as e:
        s["error"] = repr(e)
        raise
    finally:
        s["start"], s["ms"] = start, round((time.time() - start) * 1000)
        _current.reset(token)
        with open("traces.jsonl", "a") as f:
            f.write(json.dumps(s, default=str) + "\\n")


# In the agent loop:
with span("agent run", task=task):
    ...
    with span("llm", model=MODEL, iteration=i) as s:
        response = client.messages.create(...)
        s.update(stop_reason=response.stop_reason, output=response.content,
                 input_tokens=response.usage.input_tokens, output_tokens=response.usage.output_tokens)
    ...
    with span(block.name, kind="tool", input=block.input) as s:
        s["output"] = run_tool(block)["content"]
`

const PRODUCTION = `
from concurrent.futures import ThreadPoolExecutor, TimeoutError
from functools import lru_cache
import anthropic

# The SDK already retries rate limits and server errors with exponential backoff (Topic 3).
client = anthropic.Anthropic(max_retries=4, timeout=120.0)
FALLBACK = "claude-sonnet-5-5"
tool_pool = ThreadPoolExecutor(max_workers=8)


def call_model(**kwargs):
    try:
        return client.messages.create(**kwargs)
    except (anthropic.APITimeoutError, anthropic.InternalServerError):
        # Retries are used up: try a different model before giving up on the user.
        return client.messages.create(**{**kwargs, "model": FALLBACK})


def run_tool_with_timeout(block, seconds=30):
    future = tool_pool.submit(run_tool, block)
    try:
        return future.result(timeout=seconds)
    except TimeoutError:
        return {"type": "tool_result", "tool_use_id": block.id, "is_error": True,
                "content": f"{block.name} took longer than {seconds}s. Try a narrower request."}


@lru_cache(maxsize=10_000)
def convert_currency(amount, source, target, date):
    # Same inputs, same answer: cache tool results that can't change.
    ...


# Prompt caching: mark the long, unchanging prefix so repeat requests read it at a fraction of the price.
SYSTEM = [{"type": "text", "text": SYSTEM_PROMPT, "cache_control": {"type": "ephemeral"}}]
`

export function EvaluationArticle() {
  return (
    <>
      <section className="topic prose">
        <p className="prose-intro">
          Every topic so far has ended with an agent that seems to work. “Seems” is the problem. You try it on a few
          questions, it does well, you change the prompt to fix one case, and you have no idea what that did to the
          others. Evaluation replaces that feeling with a number you can trust, and traces replace guessing with a
          record of what actually happened. This is what turns a demo into something you can improve on purpose.
        </p>
      </section>

      <ArticleSection n={1} title="Why evaluation is hard for agents">
        <p>
          Testing ordinary software is about checking that the same input gives the same output. Agents break both
          halves of that.
        </p>
        <h3 className="ev-h3">Many valid paths to the same answer</h3>
        <p>
          An agent chooses its own steps, so two good runs on the same task can look completely different. One
          searches twice and calculates; another finds a page that already has the comparison. A test that checks
          the exact sequence of tool calls fails the second run for being efficient. Worse, a run can follow the
          expected path perfectly and still get the answer wrong:
        </p>
        <Figure caption="Four runs of one task. The path doesn’t tell you which answers are right.">
          <PathsDiagram />
        </Figure>
        <p>
          So grade the <strong>outcome</strong> first: is the answer right, is the file changed correctly, is the
          booking in the database? Look at the <Term id="trajectory">trajectory</Term> only for things that matter
          whatever the answer: it didn’t call a forbidden tool, it asked before an irreversible action, it stayed
          within a step budget. SWE-bench (Jimenez et al., 2023) is the standard example of outcome grading: each
          of its tasks is a real GitHub issue, and the agent passes if the repository’s own tests pass after its
          change, however it got there.
        </p>
        <h3 className="ev-h3">Non-deterministic outputs</h3>
        <p>
          The same agent on the same task can succeed on one try and fail on the next, because sampling (Topic 2)
          and small differences early in a run grow into different paths. One run per case tells you little. Run
          each case several times and you can measure two different things.{' '}
          <Term id="pass-at-k">pass@k</Term> asks whether the agent solved a task at least once in k tries: useful
          when you can retry or have something check the answers.{' '}
          <Term id="pass-hat-k">pass^k</Term>, from τ-bench (Yao et al., 2024), asks whether it solved the task
          every time: what a customer service agent needs, since each customer gets one try. τ-bench found that
          agents which looked reasonable on a single try became far less impressive when asked to succeed
          consistently:
        </p>
        <Figure>
          <PassKDemo />
        </Figure>
      </ArticleSection>

      <ArticleSection n={2} title="Building evaluations">
        <p>
          An <Term id="eval">eval</Term> has three parts: tasks, a way to run the agent on each, and a grader. None
          of them needs a framework. A JSON file, a loop and a few functions are enough to start.
        </p>
        <h3 className="ev-h3">Test datasets of tasks and expected outcomes</h3>
        <p>
          Start with 20 to 50 cases. Anthropic began evaluating its research system with about 20 (Topic 8), because
          early changes make big enough differences to see. Take them from real use when you can: questions people
          actually asked, and every failure you have seen. Then fill the gaps on purpose with edge cases: ambiguous
          requests, impossible ones, ones that should be refused, ones that need many steps. An{' '}
          <Term id="eval-dataset">eval dataset</Term> made only of easy cases scores 100% and teaches you nothing.
        </p>
        <p>
          Each case says what success means, in the most checkable form available. For agents that use live data,
          prefer answers that don’t change (a unit conversion, a fact, a calculation) or check the reasoning rather
          than the number, or the suite starts failing when prices do:
        </p>
        <Figure>
          <Code title="cases.jsonl" lang="json" code={CASES} />
        </Figure>
        <h3 className="ev-h3">Code-based checks vs. LLM-as-judge vs. human review</h3>
        <Figure>
          <GraderTable />
        </Figure>
        <p>
          Use a <Term id="code-grader">code-based grader</Term> wherever a rule can decide: they are free, instant
          and never change their mind. Use an <Term id="llm-judge">LLM judge</Term> for what rules can’t check,
          with a specific <Term id="rubric">rubric</Term> and a yes-or-no verdict rather than a score from 1 to 10,
          which drifts. Zheng et al. (2023) found that strong judges agreed with human preferences over 80% of the
          time, about as often as people agree with each other, but also that they favour whichever answer comes
          first, longer answers, and their own model’s answers. Every grader makes mistakes of its own kind:
        </p>
        <Figure>
          <GraderDemo />
        </Figure>
        <p>
          So check the grader before you trust it. Label 50 or so answers yourself, run the judge on the same
          answers, and read every disagreement. Usually the rubric is vague, and fixing it fixes the judge. Expect
          your own criteria to move too: Shankar et al. (2024) found that people refine what they mean by “good”
          while grading, so the first rubric is never the final one.
        </p>
        <Figure>
          <Code title="graders.py" lang="python" code={GRADERS} />
        </Figure>
        <h3 className="ev-h3">Measuring success rate, steps, cost and latency</h3>
        <p>
          Success is not the only number. Two prompts with the same success rate are not equal if one takes twice
          the steps, and a model that scores 2 points higher at 5 times the cost may not be worth it. Record all
          four for every case, keep every answer, and tag the results with the commit that produced them, so you
          can compare two runs case by case instead of only by their totals:
        </p>
        <Figure>
          <Code title="run_evals.py" lang="python" code={RUNNER} />
        </Figure>
      </ArticleSection>

      <ArticleSection n={3} title="Observability">
        <p>
          An eval tells you how often the agent fails. It doesn’t tell you why. For that you need to see inside a
          run: every model call with its full input and output, every tool call with its arguments and result, and
          how long and how many tokens each took. That is <Term id="observability">observability</Term>, and for
          agents its unit is the <Term id="trace">trace</Term>.
        </p>
        <h3 className="ev-h3">Tracing every model call and tool call</h3>
        <p>
          A trace is a tree of spans, one per step, each pointing to its parent. Topic 5 wrote one log line per
          event; spans add the structure that makes long runs, retries and sub-agents (Topic 8) readable. The answer
          to “why did it get this wrong?” is usually a few spans before the end:
        </p>
        <Figure>
          <TraceDemo />
        </Figure>
        <p>
          You can build basic tracing in about thirty lines. A context variable tracks the current span, so nested
          calls find their parent without passing ids around:
        </p>
        <Figure>
          <Code title="tracing.py" lang="python" code={TRACING} />
        </Figure>
        <h3 className="ev-h3">Tools like LangSmith, Langfuse and Braintrust</h3>
        <p>
          A JSONL file is fine for one developer. Past that, use a tracing platform. LangSmith (from the LangChain
          team), Langfuse (open source, can be self-hosted) and Braintrust all store traces, show them as trees,
          let you search and filter runs, attach scores and human labels to them, and turn any trace into a test
          case with one click. Most of them can also run your eval suites and compare results across versions.
          Many agent frameworks (Topic 9) send traces to them automatically, and OpenTelemetry now has standard
          names for model and tool call attributes, so traces can move between tools. Remember that traces hold
          everything the agent saw, including users’ personal data, so they need the same care as your database
          (Topic 11).
        </p>
      </ArticleSection>

      <ArticleSection n={4} title="Improving performance">
        <h3 className="ev-h3 ev-h3-first">Error analysis: reading failed traces</h3>
        <p>
          The most effective way to improve an agent is also the least glamorous: read the failures.{' '}
          <Term id="error-analysis">Error analysis</Term> means opening each failed trace, writing one line about
          the first thing that went wrong, then grouping the lines into categories and counting them. Invent the
          categories from what you see, not from a list you had in mind. Hamel Husain, who has helped many teams
          with this, argues that it is the step most teams skip and the one that matters most. The count tells you
          where to spend your effort:
        </p>
        <Figure>
          <ErrorAnalysisDemo />
        </Figure>
        <h3 className="ev-h3">Iterating on prompts and tool descriptions</h3>
        <p>
          With the biggest category in hand, make one change aimed at it, rerun the whole suite, and compare. Most
          fixes are one of a few kinds. Restate the task: have the agent write down who, what and constraints before
          it acts. Fix a tool description (Topic 4): say what format inputs take, what the tool can’t do, and what
          errors mean. Improve error messages, so a failed call tells the model how to recover. Or add a check in
          the harness for something that keeps going wrong. Rerunning everything is what catches a{' '}
          <Term id="regression">regression</Term>: the fix for one case that quietly breaks three others.
        </p>
        <p>
          Then ask whether the change really helped. Small suites are noisy, and a few points of difference between
          two runs is often chance:
        </p>
        <Figure>
          <NoiseDemo />
        </Figure>
        <p>
          Compare the two versions on the same cases, case by case, rather than comparing two totals: it removes the
          noise from which cases happen to be hard. Run each case a few times. And report a margin of error with
          every score, as Anthropic’s Evan Miller (2024) recommends for model evaluations in general. A change that
          turns ten failures into passes is real; one that moves the total by a case or two needs more data.
        </p>
        <h3 className="ev-h3">Model selection and routing for cost</h3>
        <p>
          Your eval suite is also how you choose a model. Run it with each candidate and compare success, cost and
          latency together. The usual result is that the largest model wins on the hardest cases and a smaller one
          is just as good on the rest, at a fraction of the price and much faster. <Term id="model-routing">Model
          routing</Term> uses that: a cheap classifier or simple rules send easy requests to a small model and hard
          ones to a large one, and the eval tells you whether the routed system still passes. Rerun the suite
          whenever a provider releases a new model, too. Newer is usually better, but not on every case.
        </p>
      </ArticleSection>

      <ArticleSection n={5} title="Production concerns">
        <p>
          A passing eval suite means the agent works in your test conditions. Production adds slow networks, flaky
          tools, unexpected inputs, more traffic, and a bill.
        </p>
        <h3 className="ev-h3">Timeouts and retries</h3>
        <p>
          Every external call needs a timeout, including tools, or one hung request holds a user waiting forever.
          The Anthropic SDK retries rate limits and server errors with backoff on its own (Topic 3); configure how
          many times, and decide what happens after the last retry: a fallback model, a cached answer, or an honest
          error. Tool timeouts should come back to the model as an error result it can act on, not as an exception
          that ends the run.
        </p>
        <h3 className="ev-h3">Cost controls and budgets</h3>
        <p>
          Topic 11 covers hard limits per run and per user as a safety measure. Here the point is visibility: log tokens and cost for every
          run, chart cost per task over time, and alert when it moves. Cost usually creeps up rather than jumping,
          as conversations get longer, the context fills with tool results, or a prompt change makes the agent take
          more steps. Your eval results already record tokens per case, so a change that makes the agent 30% more
          expensive shows up before it ships.
        </p>
        <h3 className="ev-h3">Caching</h3>
        <p>
          Two kinds of caching pay off. <Term id="prompt-caching">Prompt caching</Term> (Topic 3) makes the
          unchanging start of every request, the system prompt and tool definitions, much cheaper and faster to
          process on repeat calls, which matters for agents because every loop iteration resends it. Tool result
          caching skips calls whose answers can’t have changed, such as a conversion rate for a past date. Don’t
          cache whole agent answers unless the questions really repeat exactly; similar questions often need
          different answers.
        </p>
        <Figure>
          <Code title="production.py" lang="python" code={PRODUCTION} />
        </Figure>
        <h3 className="ev-h3">Monitoring after deployment</h3>
        <p>
          Your test set covers what you thought of. Production shows you everything else. Trace every run, put the
          key numbers on a dashboard, and grade a sample of real runs as they happen with the same judges, which is{' '}
          <Term id="online-eval">online evaluation</Term>. Add the cheapest signal of all: whether users clicked
          thumbs down, retried, or asked the same thing again.
        </p>
        <Figure>
          <MetricsTable />
        </Figure>
        <p>
          Then close the loop. Every production failure you find becomes a new test case, so the suite grows toward
          what users actually do and the same failure can’t quietly return:
        </p>
        <Figure caption="The improvement loop. Each pass makes the eval suite more like real use.">
          <Flywheel />
        </Figure>
        <Callout label="Checkpoint: your agent scores 85% on 20 cases. A new prompt scores 90%. Ship it?">
          <p>
            Not on that evidence alone. One case is 5 points on a 20-case suite, so the difference may be a single
            lucky run. Compare the two prompts case by case: which cases changed, and in which direction? Run each
            case a few times. Read the newly failing traces, since a new prompt that fixes two cases and breaks one
            is a different story from one that fixes one. Check that steps, cost and latency didn’t get worse. If it
            still looks better, ship it to a small group and watch the online numbers. Then add the cases that
            taught you something to the suite.
          </p>
        </Callout>
      </ArticleSection>
    </>
  )
}
