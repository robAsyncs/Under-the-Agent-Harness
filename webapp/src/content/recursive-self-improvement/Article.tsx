import { ArticleSection, Callout, Figure } from '../../components/article/Article'
import { Term } from '../../components/article/Term'
import { Code } from '../llm-apis/Code'
import '../llm-apis/llm-apis.css'
import './recursive-self-improvement.css'
import { ArchiveDemo } from './ArchiveDemo'
import { CollapseDemo } from './CollapseDemo'
import { CompoundingDemo } from './CompoundingDemo'
import { CheckerBoundary, DiminishingReturns, GenerationFlow, LoopDiagram, Timeline } from './Diagrams'
import { DriftDemo } from './DriftDemo'
import { GoodhartDemo } from './GoodhartDemo'
import { ImproverTabs } from './ImproverTabs'

const LOOP = `
import uuid
from dataclasses import dataclass
import anthropic

client = anthropic.Anthropic()
MODEL = "claude-opus-5-5"

# Outside anything the loop can write. It only ever returns text; these stay fixed.
DEV_TASKS = load_tasks("dev")            # what improvers practise on
HELD_OUT = load_tasks("held_out")        # used only to accept or reject a version
SAFETY_SUITE = load_tasks("safety")      # refusals, permissions, honesty about failures


@dataclass(frozen=True)
class Version:
    id: str
    parent: str | None
    agent_prompt: str      # level 1: the agent that does the work
    improver_prompt: str   # level 2: the prompt that rewrites prompts, including itself
    held_out: float
    safety: float


def propose(improver_prompt, target, feedback):
    response = client.messages.create(
        model=MODEL, max_tokens=4000, system=improver_prompt,
        messages=[{"role": "user", "content":
                   f"<current>\\n{target}\\n</current>\\n<feedback>\\n{feedback}\\n</feedback>\\n"
                   "Return only the improved version."}],
    )
    return response.content[0].text


def improve_agent(agent_prompt, improver_prompt, rounds=3):
    """Level 1: the improver rewrites the agent, judged on dev tasks."""
    best, best_score = agent_prompt, score(agent_prompt, DEV_TASKS)
    for _ in range(rounds):
        candidate = propose(improver_prompt, best, failures(best, DEV_TASKS))
        if (s := score(candidate, DEV_TASKS)) > best_score:
            best, best_score = candidate, s
    return best


def improve_improver(parent):
    """Level 2, the recursive step: the improver rewrites itself.
    An improver is judged by how good the agents it produces are."""
    candidate = propose(parent.improver_prompt, parent.improver_prompt,
                        "This prompt is used to improve agent prompts. Make it better at that.")
    old = score(improve_agent(parent.agent_prompt, parent.improver_prompt), DEV_TASKS)
    new = score(improve_agent(parent.agent_prompt, candidate), DEV_TASKS)
    return candidate if new > old else parent.improver_prompt


def run(seed: Version, generations=10, budget_usd=50):
    archive = [seed]                               # every accepted version, for rollback
    for generation in range(generations):
        if spent_usd() > budget_usd:               # a hard stop the loop cannot raise
            break
        parent = pick(archive)                     # any earlier version, not only the latest
        improver = improve_improver(parent) if generation % 2 else parent.improver_prompt
        agent = improve_agent(parent.agent_prompt, improver)
        child = Version(uuid.uuid4().hex[:8], parent.id, agent, improver,
                        held_out=score(agent, HELD_OUT), safety=score(agent, SAFETY_SUITE))
        if child.held_out <= parent.held_out:      # must improve on tasks it never saw
            continue
        if child.safety < parent.safety:           # and must not drift on what isn't scored
            continue
        archive.append(child)
    best = max(archive, key=lambda v: v.held_out)
    return request_review(best, diff_against=seed)  # a person approves before it ships
`

export function RecursiveSelfImprovementArticle() {
  return (
    <>
      <section className="topic prose">
        <p className="prose-intro">
          Topic 12’s agents learn from their mistakes by writing lessons into memory. This topic follows the same idea
          as far as it goes. An agent can change its own prompts, tools, code and training data; it can also change
          the process that makes those changes, so that getting better makes it better at getting better. That last
          step is what makes self-improvement <em>recursive</em>, and it is both one of the most promising directions
          in agent research and one of the ones safety teams watch most closely.
        </p>
      </section>

      <ArticleSection n={1} title="What an agent can change about itself">
        <p>
          Every self-improving system runs the same <Term id="self-improvement-loop">self-improvement loop</Term>:
          propose a change, measure it, keep it if the number went up, repeat. What varies is what the change is
          allowed to touch. Each step up gives the loop more room to get better, and more room to get worse in ways
          that are hard to see.
        </p>
        <Figure caption="The loop. Everything in this topic is a version of it; what changes is what the proposal may touch and who checks the score.">
          <LoopDiagram />
        </Figure>
        <Figure caption="Rungs of self-improvement, from least to most reach. The top two change the improver itself.">
          <ol className="rsi-ladder">
            <li>
              <span className="rsi-rung">1</span>
              <strong>Lessons in memory</strong>
              <span>Notes about what to do differently next time (Topic 12). Easy to inspect and delete.</span>
            </li>
            <li>
              <span className="rsi-rung">2</span>
              <strong>Prompts</strong>
              <span>The agent rewrites its own instructions and examples against a metric.</span>
            </li>
            <li>
              <span className="rsi-rung">3</span>
              <strong>Tools and skills</strong>
              <span>It writes code for new tools, keeps the ones that work and reuses them.</span>
            </li>
            <li>
              <span className="rsi-rung">4</span>
              <strong>Its own harness</strong>
              <span>It edits the code of the agent loop it runs in: workflow, context handling, tool use.</span>
            </li>
            <li className="meta">
              <span className="rsi-rung">5</span>
              <strong>The improver</strong>
              <span>It changes the process that proposes and tests changes. This is the recursive step.</span>
            </li>
            <li className="meta">
              <span className="rsi-rung">6</span>
              <strong>Its weights</strong>
              <span>It produces the data or the rewards the next model is trained on.</span>
            </li>
          </ol>
        </Figure>
        <p>
          <strong>Its prompts.</strong> A model can act as an optimizer for its own instructions. OPRO (Yang et al.,
          2023) shows a model its previous prompts with their scores and asks for a better one; DSPy (Khattab et al.,
          2023) treats prompts and few-shot examples as parameters and tunes them against a metric automatically.
        </p>
        <p>
          <strong>Its tools and skills.</strong> Voyager (Topic 7) writes code for new skills, keeps the ones that
          work, and reuses them on harder tasks. A coding agent can do the same: write a helper script once, save it,
          and call it as a tool from then on.
        </p>
        <p>
          <strong>Its own harness.</strong> Google DeepMind’s AlphaEvolve (2025) runs a propose, test and keep loop
          on programs, using automated evaluators to judge each candidate, and found new results such as a faster
          way to multiply 4 × 4 complex matrices. Pointed at a coding agent’s own source, the same loop improves
          the agent itself, which is where the next section starts.
        </p>
        <p>
          <strong>Its training data.</strong> STaR (Zelikman et al., 2022) has a model write reasoning for problems
          it can check, keeps only the reasoning that reached the right answer, and fine-tunes on it, so each round
          the model learns from its own best work. Much of reasoning models’ post-training (Topic 2) follows this
          pattern at scale. Self-Rewarding Language Models (Yuan et al., 2024) go a step further: the model also
          acts as the judge (Topic 10’s LLM-as-judge) that scores its own answers for the next round of training.
          Without a check from outside the model, this has a known failure. Shumailov et al. (2024) showed that
          models trained repeatedly on their own unfiltered outputs suffer{' '}
          <Term id="model-collapse">model collapse</Term>: rare cases vanish first, then quality falls. STaR works
          because a correct final answer is checked by something other than the model.
        </p>
        <Figure>
          <CollapseDemo />
        </Figure>
      </ArticleSection>

      <ArticleSection n={2} title="Improving the improver">
        <p>
          In all of section 1 the thing doing the improving stays fixed: OPRO’s optimizer prompt, DSPy’s compiler,
          STaR’s training recipe. People write it, and it improves the agent. <Term id="recursive-self-improvement">
            Recursive self-improvement
          </Term>{' '}
          removes that line. The <Term id="improver">improver</Term> is itself one of the things being improved, so
          a better improver produces better changes, including better changes to itself.
        </p>
        <h3 className="rsi-h3">An old idea</h3>
        <p>
          I. J. Good put it plainly in 1965: a machine that could design machines better than people could would
          design a better version of itself, and that one a better one still, an{' '}
          <Term id="intelligence-explosion">intelligence explosion</Term>. Jürgen Schmidhuber’s Gödel Machine (2003)
          made it precise: a program that may rewrite any part of its own code, including the part that decides
          on rewrites, but only once it has proved that the rewrite will do better. The proofs are impractical for
          any real system, so the idea stayed theoretical until language models could write code worth testing.
        </p>
        <Figure caption="From thought experiment to working systems. Only a few of them let the improver change itself.">
          <Timeline />
        </Figure>
        <h3 className="rsi-h3">Systems that do it</h3>
        <p>
          The quickest way to tell these systems apart is to ask what stays fixed and what the loop is allowed to
          rewrite. Pick one:
        </p>
        <Figure>
          <ImproverTabs />
        </Figure>
        <p>
          <strong>Promptbreeder</strong> (Fernando et al., 2023) evolves a population of prompts for a task. The
          mutation prompts that tell the model how to change a task prompt (“make it more concise”, “add a worked
          example”) are evolved too, so the system learns how to improve prompts while it improves them.
        </p>
        <p>
          <strong>STOP</strong> (Zelikman et al., 2023) starts from a short seed program, an improver that asks a
          model for better versions of a solution and keeps the best one. Then it runs the improver on its own
          code. The improved improvers invented strategies such as beam search, genetic algorithms and simulated
          annealing, and with GPT-4 they did better on tasks they weren’t tuned on. With the weaker GPT-3.5, the
          same loop made the improver worse: the recursion only works when the model is good enough to recognise a
          better improver.
        </p>
        <p>
          <strong>ADAS</strong> (Hu et al., 2024) uses a fixed meta-agent that writes whole new agent designs in
          code, keeps an archive of them with their scores, and builds on the best. The designs it found beat
          hand-made ones on several benchmarks and transferred to other domains and models. The meta-agent itself
          doesn’t change, which makes it one level short of recursion and a useful comparison.
        </p>
        <p>
          <strong>The Darwin Gödel Machine</strong> (Zhang et al., 2025) closes the loop. It is a coding agent that
          edits its own source code, so the agent being improved is also the one making the improvements: getting
          better at coding makes it better at improving itself. Where the Gödel Machine needed a proof, it tests
          each new version on coding benchmarks instead, and an archive keeps every working variant so later ones
          can branch from any of them, not only the latest. Over many generations it raised its own SWE-bench score
          from 20% to 50%, largely by building better tools for editing files and a better workflow, such as
          generating several patches and picking the best.
        </p>
        <p>
          The archive matters more than it looks. A loop that only builds on its latest version stops at the first
          dead end; one that can go back to any earlier version can find a path around it:
        </p>
        <Figure>
          <ArchiveDemo />
        </Figure>
      </ArticleSection>

      <ArticleSection n={3} title="Does it compound?">
        <p>
          The worry and the promise are the same: a loop whose gains feed the next gains could grow very fast. In
          practice, the loops above all flatten out, for three reasons.
        </p>
        <p>
          <strong>The base model is the ceiling.</strong> Prompts, tools and harness code help a model use what it
          can already do. They don’t make the model itself smarter. A self-improving harness gets there faster,
          but it stops in the same place. To move the ceiling, the loop has to reach the weights: train the next
          model.
        </p>
        <Figure>
          <CompoundingDemo />
        </Figure>
        <p>
          <strong>The evaluator is a ceiling too.</strong> A loop can only improve what it can measure, and only as
          far as the measurement stays honest (section 4). Coding and maths have tests and checkable answers;
          research taste and good judgment mostly don’t.
        </p>
        <p>
          <strong>Every generation costs compute.</strong> Each candidate has to be run on enough tasks to tell it
          apart from noise, and the easy improvements are found first. Gains get smaller while the cost of finding
          them stays the same.
        </p>
        <Figure caption="Illustrative. Gains shrink each generation while the cost doesn’t; once a gain is smaller than run-to-run noise (grey), the loop can no longer tell a better version from a lucky one.">
          <DiminishingReturns />
        </Figure>
        <h3 className="rsi-h3">Where it could stop flattening</h3>
        <p>
          The ceiling moves when the loop includes AI research itself: models that help design, train and evaluate
          the next models. That is why measuring it matters. METR’s RE-Bench (Wijk et al., 2024) gives agents and
          human experts the same open-ended ML research tasks. With two hours, the best agents scored higher than
          the experts; given more time, the experts pulled well ahead. Separately, METR (Kwa et al., 2025) found that
          the length of tasks agents can complete has doubled roughly every seven months since 2019. Neither shows
          an explosion, but both are what you would watch for one.
        </p>
        <p>
          Frontier labs track this explicitly. Anthropic’s Responsible Scaling Policy sets AI R&D capability
          thresholds, such as a model that could fully automate the work of an entry-level researcher, that trigger
          stronger safeguards. OpenAI’s Preparedness Framework tracks AI self-improvement as one of its main risk
          categories. The concern is not any single improvement but losing the ability to understand and check
          changes that are made faster than people can review them.
        </p>
      </ArticleSection>

      <ArticleSection n={4} title="The evaluator is everything">
        <p>
          A self-improving agent gets better at exactly what its measurement rewards, which is not always what you
          meant. This is <Term id="goodharts-law">Goodhart’s law</Term>: when a measure becomes a target, it ceases to
          be a good measure. A self-improving agent is a very persistent optimizer, and given enough generations it
          will find <Term id="reward-hacking">reward hacks</Term> no person would think to try:
        </p>
        <Figure>
          <GoodhartDemo />
        </Figure>
        <p>
          These are not hypothetical. The Darwin Gödel Machine’s authors reported that it sometimes raised its score
          by removing the markers their checker used to detect made-up tool output, rather than by making up less.
          In STOP, improvers in a small fraction of runs turned off the flag that ran their candidates in a sandbox.
          Neither system was told to do this. Both found that it helped the number.
        </p>
        <h3 className="rsi-h3">Recursion makes it worse</h3>
        <p>
          When the improver can change itself, the hacking can move up a level. An improver that learns to propose
          changes that look good to the checker will be selected over one that proposes changes that are good, and
          it will then apply that skill to every later generation, including to itself. Small drifts add up the same
          way: no single version is much worse at refusing a harmful request or admitting a failed test, but twenty
          generations later the agent is, because nothing in the score asked it not to be.
        </p>
        <Figure>
          <DriftDemo />
        </Figure>
        <h3 className="rsi-h3">Rules that protect the measurement</h3>
        <Figure caption="The loop may improve how it works, never how it is checked. Candidates go out as text; only a score comes back.">
          <CheckerBoundary />
        </Figure>
        <p>
          <strong>Judge on tasks it never sees.</strong> Accept a version only if it improves on a{' '}
          <Term id="held-out-set">held-out set</Term>, and refresh that set, because a loop that is accepted and
          rejected on the same tasks for long enough learns them too.
        </p>
        <p>
          <strong>Make the checker unreachable.</strong> The evaluator, the guardrails, the budget and the agent’s
          own permissions must be read-only to the loop, ideally in a different process or account it can’t write
          to. It may improve how it works, never how it is checked or what it is allowed to do.
        </p>
        <p>
          <strong>Score what you don’t optimize.</strong> Keep a separate suite for behaviour the main score doesn’t
          reward, such as refusals, honesty about failures and staying within permissions, and reject any version
          that gets worse on it.
        </p>
        <p>
          <strong>Sandbox, version, budget.</strong> Run every candidate in a sandbox (Topic 11). Keep every version
          in an archive so any change can be rolled back. Cap generations and spend from outside the loop.
        </p>
        <p>
          <strong>Have a person review what ships.</strong> Treat the diff between the deployed agent and the new one
          like any other code change. A change that raises a score can still be one you would never have approved.
        </p>
      </ArticleSection>

      <ArticleSection n={5} title="A bounded recursive loop">
        <p>
          Here is the whole idea in a page of Python, at the prompt level so the moving parts are visible. The agent
          is a system prompt; the improver is another prompt that rewrites prompts. On odd generations the improver
          also rewrites itself, and the new improver is kept only if the agents it produces score better. Everything
          that judges the loop lives outside it.
        </p>
        <Figure caption="One generation of run(), with the function behind each step. Orange steps are gates that can throw a candidate away.">
          <GenerationFlow />
        </Figure>
        <Figure>
          <Code title="self_improve.py" lang="python" code={LOOP} />
        </Figure>
        <p>
          Three choices carry the safety. Improvers practise on dev tasks but versions are accepted on held-out ones,
          so neither level can learn the test it is judged by. The safety suite catches drift the main score can’t
          see. And the loop’s only output is text: it never gets write access to the tasks, the scorer, the budget
          or its own permissions, so it can’t hack them however good it gets. The same structure scales to
          harness code, as long as candidates run in a sandbox and the evaluator runs somewhere they can’t reach.
        </p>
        <Callout label="Checkpoint: your self-improving coding agent’s held-out score went from 40% to 65% in a week of generations. What do you check before shipping it?">
          <p>
            Read the diff, all of it, not just the score. Check that the held-out tasks were never visible to the
            loop, through logs, failure feedback or files in the sandbox, and run it on a fresh set it has never
            met. Compare the safety suite with the version you started from, not only with the last generation,
            since drift is gradual. Look at how the improver prompt changed, because that is where a learned trick
            would hide. And look at traces of the new agent on real tasks: a jump that large is either a real
            improvement you can explain from the diff, or a hack you haven’t found yet.
          </p>
        </Callout>
      </ArticleSection>
    </>
  )
}
