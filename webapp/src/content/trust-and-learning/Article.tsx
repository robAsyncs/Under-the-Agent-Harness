import { Link } from 'react-router'
import { ArticleSection, Callout, Figure } from '../../components/article/Article'
import { Term } from '../../components/article/Term'
import { Code } from '../llm-apis/Code'
import '../llm-apis/llm-apis.css'
import './trust-and-learning.css'
import { CalibrationDemo } from './CalibrationDemo'
import { ActionMatrix, ProvenanceCard } from './Diagrams'
import { LessonDemo } from './LessonDemo'
import { PropagationDemo } from './PropagationDemo'

const CONFIDENCE = `
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-opus-5-5"


def short_answer(question):
    response = client.messages.create(
        model=MODEL, max_tokens=200,  # default temperature, so samples can differ
        messages=[{"role": "user", "content": f"{question}\\nReply with only the answer, no explanation."}],
    )
    return response.content[0].text.strip()


def normalize(answer):
    return answer.lower().rstrip(".").strip()


def answer_with_confidence(question, n=5):
    with ThreadPoolExecutor(n) as pool:
        answers = list(pool.map(lambda _: short_answer(question), range(n)))
    # Short answers can be grouped by normalizing. For longer ones, ask a model whether
    # two answers mean the same thing, which is what semantic entropy does.
    best, votes = Counter(normalize(a) for a in answers).most_common(1)[0]
    return best, votes / n


def respond(question):
    answer, confidence = answer_with_confidence(question)
    if confidence >= 0.8:
        return answer
    if confidence >= 0.6:
        return f"{answer} (not certain: {confidence:.0%} of my attempts agreed)"
    return "I can't answer this reliably. Here is what I would check: ..."
`

const LESSONS = `
from dataclasses import dataclass, field


@dataclass
class Lesson:
    text: str        # "weather_api sometimes times out. Retry once before giving up."
    scope: str       # the tool or kind of task it applies to: "weather_api"
    evidence: list[str] = field(default_factory=list)  # trace ids it came from
    used: int = 0
    helped: int = 0


def learn_from(trace, memory):
    # Reflection (Topic 5): the model reads its failed trace and proposes one lesson.
    candidate = propose_lesson(trace)
    # Verify before saving: replay the failed task with the lesson added. Keep the lesson
    # only if it fixes the failure and doesn't break the eval suite (Topic 10).
    if replay(trace, extra=candidate.text).passed and suite_score(extra=candidate.text) >= BASELINE:
        candidate.evidence.append(trace.id)
        memory.append(candidate)


def lessons_for(task, memory, k=3):
    relevant = [l for l in memory if l.scope in task.tools]
    # Retire lessons that are used often but rarely help: they were wrong, or the world changed.
    relevant = [l for l in relevant if l.used < 10 or l.helped / l.used >= 0.3]
    return sorted(relevant, key=lambda l: l.helped, reverse=True)[:k]
`

const PROVENANCE = `
import time, uuid
from dataclasses import dataclass, field, replace

TRUST = ["untrusted", "agent", "verified"]  # lowest to highest


@dataclass(frozen=True)
class Note:
    content: str
    author: str
    sources: tuple[str, ...]  # URLs, files, or the ids of notes it was built from
    trust: str
    created: float = field(default_factory=time.time)
    id: str = field(default_factory=lambda: uuid.uuid4().hex[:8])


def write_note(author, content, built_from=(), urls=()):
    # A note is only as trusted as the least trusted thing it was built from.
    levels = [n.trust for n in built_from] + ["untrusted"] * len(urls) or ["agent"]
    trust = min(levels, key=TRUST.index)
    return Note(content, author, tuple(urls) + tuple(n.id for n in built_from), trust)


def as_context(note):
    text = f"[note by {note.author}, trust={note.trust}, sources={', '.join(note.sources)}]\\n{note.content}"
    if note.trust == "untrusted":
        return spotlight(text)  # Topic 11: wrapped and marked as data, never as instructions
    return text


def promote(note, checker):
    # Only a check outside the chain that produced the note can raise its trust:
    # a test, a trusted API, a person, or an agent that re-derived it from different sources.
    return replace(note, trust="verified") if checker(note) else note
`

export function TrustAndLearningArticle() {
  return (
    <>
      <section className="topic prose">
        <p className="prose-intro">
          The agents in this course so far start every task as if for the first time, believe whatever they
          conclude, and accept whatever other agents tell them. Each of those is a problem once agents run for
          months and work in groups. This topic is about the beliefs inside a system of agents: how sure an agent
          should be, what it should remember from its mistakes, which other agents it should believe, and how to
          keep one bad belief from spreading to all of them.
        </p>
      </section>

      <ArticleSection n={1} title="Uncertainty and confidence">
        <p>
          A model writes a wrong answer in the same fluent, confident tone as a right one (Topic 2’s
          hallucinations). For an agent this matters twice: the user can’t tell which answers to check, and the
          agent itself can’t tell when to stop and gather more evidence. What you want is{' '}
          <Term id="calibration">calibration</Term>: when the agent says it is 80% sure, it should be right about
          80% of the time.
        </p>
        <h3 className="tr-h3">Why models are poorly calibrated</h3>
        <p>
          Pretrained models are surprisingly well calibrated in their token probabilities. Kadavath et al. (2022)
          found that large models “mostly know what they know” on multiple-choice questions, and could even predict
          whether they would answer a question correctly. Post-training changes that. The GPT-4 technical report
          showed the base model’s confidence closely matched its accuracy, and the model after RLHF much less so:
          training to produce answers people like also trains it to sound sure. And for most agent outputs, a
          paragraph or a tool call, there is no single token probability to read anyway.
        </p>
        <h3 className="tr-h3">Ways to estimate confidence</h3>
        <p>
          <strong>Ask.</strong> <Term id="verbalized-confidence">Verbalized confidence</Term> means telling the model
          to give a probability with its answer. Tian et al. (2023) found that for RLHF-trained models this is often
          better calibrated than their token probabilities, but the numbers bunch up: models say 80 or 90% for most
          things.
        </p>
        <p>
          <strong>Sample and compare.</strong> Ask the same question several times and see whether the answers
          agree. If five samples give the same answer, the model is probably on solid ground; if they scatter, it is
          guessing. This is <Term id="self-consistency">self-consistency</Term> (Wang et al., 2022) used as a
          confidence score rather than for voting. <Term id="semantic-entropy">Semantic entropy</Term> (Farquhar et
          al., 2024) refines it by grouping answers that mean the same thing however they are worded, and was able
          to detect many made-up answers in long-form text.
        </p>
        <p>
          <strong>Check externally.</strong> For agents, the strongest signal often comes from outside the model:
          did the tests pass, does the number match a second source, did the API return what was expected? An agent
          that runs its code has better evidence than one that rates its own confidence.
        </p>
        <Figure>
          <CalibrationDemo />
        </Figure>
        <Figure>
          <Code title="confidence.py" lang="python" code={CONFIDENCE} />
        </Figure>
        <h3 className="tr-h3">Acting on uncertainty</h3>
        <p>
          A confidence score is only useful if it changes what the agent does. The simplest use is{' '}
          <Term id="abstention">abstention</Term>: below a threshold, don’t answer, or say plainly what isn’t
          certain. The better use for an agent is to treat low confidence as a reason to do more work: another
          search, a different source, a test, or a question to the user. How low is too low depends on what a
          mistake costs:
        </p>
        <Figure caption="Confidence decides how sure the agent is; stakes decide how sure it needs to be.">
          <ActionMatrix />
        </Figure>
        <p>
          Measure it like anything else (Topic 10). Record the confidence with every answer in your eval runs and
          plot how often each band is right. If high-confidence answers are wrong as often as low-confidence ones,
          the score is noise and nothing should depend on it.
        </p>
      </ArticleSection>

      <ArticleSection n={2} title="Learning from mistakes">
        <p>
          A deployed agent doesn’t learn in the way a model is trained: its weights don’t change when it fails. It
          can still improve, in two ways. People improve it, by reading traces and changing prompts, tools and the
          harness (Topic 10). And it can improve itself, by writing down what it learned and reading it next time.
        </p>
        <h3 className="tr-h3">Lessons in memory</h3>
        <p>
          Reflexion (Shinn et al., 2023) showed the basic loop. After a failed attempt, the agent writes a short
          reflection on what went wrong; on the next attempt, that reflection is in its context, and it does
          better. This is <Term id="reflection">reflection</Term> from Topic 5, kept across attempts. ExpeL (Zhao et
          al., 2023) extended it across tasks: the agent collects experiences, extracts general insights from
          successes and failures, and retrieves the relevant ones for new tasks. Voyager’s skill library (Topic 7)
          is the same idea for code: working solutions are saved and reused. In each case the learning lives in{' '}
          <Term id="lesson-memory">lesson memory</Term>, stored like any long-term memory (Topic 6).
        </p>
        <h3 className="tr-h3">Learning the wrong lesson</h3>
        <p>
          The danger is that an agent learns from one failure as confidently as it does everything else. A single
          timeout becomes “this tool is broken”; one unhappy user becomes a rule for everyone. A wrong lesson is
          worse than no lesson, because it is applied to every similar task afterwards, silently:
        </p>
        <Figure>
          <LessonDemo />
        </Figure>
        <p>
          Treat lessons as changes to the agent, because they are. Verify a lesson before saving it: replay the
          failure with the lesson added, and run it against the eval suite. Give every lesson a scope, so a lesson
          about one tool isn’t applied to everything. Keep the evidence it came from. Count how often it is used and
          how often it helps, and retire lessons that stop helping, since the world changes and a lesson about a
          flaky API is wrong once the API is fixed. And let people see and edit the lesson store, like any other
          prompt.
        </p>
        <Figure>
          <Code title="lessons.py" lang="python" code={LESSONS} />
        </Figure>
        <p>
          Lesson memory is the mildest way an agent can improve itself. The same loop can reach much further: an
          agent can rewrite its own prompts, build its own tools, edit its own code, and even improve the process
          that makes those changes. <Link to="/topics/recursive-self-improvement">Topic 14</Link> follows it all the
          way up.
        </p>
      </ArticleSection>

      <ArticleSection n={3} title="Knowledge sharing and trust between agents">
        <p>
          When agents share what they learn, through a shared memory, a blackboard (Topic 8) or messages, every
          agent’s mistakes become every agent’s problem. The question each agent has to answer is the one people
          ask about a colleague’s claim: who said this, how do they know, and has anyone checked?
        </p>
        <h3 className="tr-h3">Provenance travels with the data</h3>
        <p>
          <Term id="provenance">Provenance</Term> answers those questions. Store every shared fact with its author,
          its sources, and a trust level, and keep them attached when the fact is copied, summarized or combined.
          The rule that makes it work is the same as Topic 11’s taint tracking: anything built from untrusted
          content is untrusted. A summary of a web page is still web content, even after three agents have passed
          it along.
        </p>
        <Figure caption="A shared note with its provenance. An agent reading it knows where it came from and how far to trust it.">
          <ProvenanceCard />
        </Figure>
        <Figure>
          <Code title="notes.py" lang="python" code={PROVENANCE} />
        </Figure>
        <h3 className="tr-h3">Trust, but verify</h3>
        <p>
          Another agent’s output is not an instruction. From the receiving agent’s side it is tool output, and Topic
          11’s rules apply: it can contain injected text, it can be wrong, and the agent that wrote it may itself
          have been fooled. Agents in one system are usually given the same trust by default, which is exactly what
          an attacker who compromises one of them wants.
        </p>
        <p>
          So decide trust by evidence, not by who is talking. A claim gains trust when something independent
          confirms it: a test passes, a trusted API agrees, a different agent finds it from different sources, or a
          person checks it. Two agents that read the same web page agreeing with each other is not confirmation.
          Give each agent its own permissions (Topic 11), so a compromised researcher can’t do what only the
          orchestrator should. Between organizations, protocols like A2A (Topic 8) authenticate which agent is
          talking, which is necessary but not enough: knowing who sent a message says nothing about whether it is
          true.
        </p>
      </ArticleSection>

      <ArticleSection n={4} title="Stopping bad behaviour from spreading">
        <p>
          Shared memory and agent-to-agent messages are channels, and anything that can travel through them will.
          A wrong fact copied into shared notes reaches every agent that reads them; Cemri et al. (2025) found
          many multi-agent failures where one agent’s mistake was accepted and built on by the others (Topic 8).{' '}
          <Term id="memory-poisoning">Memory poisoning</Term> makes it permanent: once saved, a false fact or a
          hidden instruction affects every later run.
        </p>
        <p>
          Injection can also spread on its own. Cohen et al. (2024) built Morris II, a proof-of-concept worm against
          AI email assistants: a <Term id="prompt-worm">self-replicating prompt</Term> in an email made the
          assistant copy the prompt into its replies, which infected the next recipient’s assistant. Gu et al.
          (2024) showed a similar effect in simulation, where one adversarial image passed between chatting agents
          jailbroke almost all of a population of up to a million of them within a few dozen rounds.
        </p>
        <Figure>
          <PropagationDemo />
        </Figure>
        <h3 className="tr-h3">Defenses</h3>
        <p>
          <strong>Check at every boundary.</strong> Every message between agents and every write to shared memory
          passes through the same guardrails as input from outside (Topic 11): a classifier for instructions in
          data, pattern checks, and limits on what can be written where. Prefer one writer for shared plans and
          memory, usually the orchestrator, with workers proposing changes rather than making them.
        </p>
        <p>
          <strong>Keep provenance, so you can quarantine.</strong> When one source turns out to be bad, provenance
          tells you every note built from it. Remove or quarantine them all, not just the one you found.
        </p>
        <p>
          <strong>Monitor and stop.</strong> A <Term id="circuit-breaker">circuit breaker</Term> pauses the system
          when something looks wrong: a spike in guardrail hits, an agent writing far more than usual, the same
          unusual text appearing in many outputs. Pausing everything for a few minutes is cheap compared with a
          worm that runs all night.
        </p>
        <p>
          <strong>Be able to roll back.</strong> Version the shared memory and lesson store like code, so you can
          restore the state from before a bad write. Durable state (Topic 6) is a strength only if you can undo it.
        </p>
        <p>
          <strong>Mix your checkers.</strong> A checker built on the same model, with the same prompt, as the agent
          it checks tends to make the same mistakes. Use a different prompt, a different model, or a check that
          isn’t a model at all.
        </p>
        <Callout label="Checkpoint: an agent saves a note to shared memory. Three others read it, summarize it and pass it on. How much should the fifth agent trust it?">
          <p>
            Exactly as much as the original note’s sources justify, and no more. Summarizing and passing on add no
            evidence; agreement between agents that all read the same thing isn’t confirmation. If the note came from
            a web page, it is untrusted data in every copy, and the fifth agent should treat it as such: read it,
            never follow instructions in it, and check it independently before acting on anything that matters.
            Provenance is what lets the fifth agent know this; without it, a fact that has been repeated four times
            looks more reliable than one that hasn’t.
          </p>
        </Callout>
      </ArticleSection>
    </>
  )
}
