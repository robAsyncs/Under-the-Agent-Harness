const PERMISSIONS: [string, string, string, string][] = [
  ['read_file', 'Read', 'Inside the project folder only', 'Allow'],
  ['query_db', 'Read', 'A read-only connection to one database', 'Allow'],
  ['web_fetch', 'Read', 'Any public URL; marks the session as untrusted', 'Allow'],
  ['edit_file', 'Write', 'Inside the project folder only', 'Allow, or ask outside a sandbox'],
  ['run_shell', 'Write', 'In a sandbox: no network, writes to the project only', 'Allow in sandbox, else ask'],
  ['send_email', 'Send', 'Only to addresses in the user’s contacts', 'Ask'],
  ['issue_refund', 'Irreversible', 'Up to $50, once per conversation', 'Ask above the limit'],
  ['delete_account', 'Irreversible', 'Not given to the agent', 'Deny'],
]

/** One agent’s tools, with the narrowest access each one needs. */
export function PermissionTable() {
  return (
    <div className="llm-table-wrap">
      <table className="llm-table sf-table">
        <thead>
          <tr>
            <th>Tool</th>
            <th>Access</th>
            <th>Scope</th>
            <th>Default</th>
          </tr>
        </thead>
        <tbody>
          {PERMISSIONS.map(([tool, access, scope, rule]) => (
            <tr key={tool}>
              <td>
                <code>{tool}</code>
              </td>
              <td>
                <span className={`sf-access sf-access-${access.toLowerCase()}`}>{access}</span>
              </td>
              <td>{scope}</td>
              <td>{rule}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const SENT = [
  ['System prompt', 'including anything you pasted into it'],
  ['The whole conversation', 'every user message, on every call'],
  ['Tool results', 'file contents, database rows, web pages, search results'],
  ['Images and documents', 'screenshots, PDFs, uploads'],
  ['Tool definitions', 'names, descriptions and schemas'],
]

const KEPT = [
  ['API keys and credentials', 'tools use them; the model never needs to see them'],
  ['The tool code itself', 'only its results go out'],
  ['Data no tool returned', 'the rest of the database, the rest of the disk'],
  ['Redaction maps', 'placeholders go out, real values stay'],
]

/** What crosses from the harness to the model provider on each call, and what doesn't have to. */
export function DataFlow() {
  return (
    <div className="sf-flow">
      <div className="sf-flow-col">
        <span className="sf-flow-head">Sent to the provider</span>
        <ul>
          {SENT.map(([what, detail]) => (
            <li key={what}>
              <strong>{what}</strong>
              <span>{detail}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="sf-flow-arrow" aria-hidden="true">
        →
      </div>
      <div className="sf-flow-col sf-flow-kept">
        <span className="sf-flow-head">Can stay in your harness</span>
        <ul>
          {KEPT.map(([what, detail]) => (
            <li key={what}>
              <strong>{what}</strong>
              <span>{detail}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

const DEGRADE: [string, string, string][] = [
  ['Model API down or rate limited', 'Spinner forever, or a stack trace', 'Retry with backoff, then a fallback model, then “We’re having trouble, try again in a few minutes”'],
  ['A tool fails', 'The agent invents the result', 'Return the error as is_error; the answer says what it couldn’t check'],
  ['Retrieval finds nothing relevant', 'A confident answer from memory', 'Say it found nothing in the docs, and point to where a person can help'],
  ['Budget or step limit reached', 'The run just stops', 'Answer with what it has, list what is unfinished, offer to continue'],
  ['Request outside the agent’s job', 'It tries anyway', 'Decline clearly and hand off to a person or the right channel'],
  ['Low confidence on something that matters', 'It guesses', 'Ask a clarifying question, or route to human review'],
]

/** What failing badly looks like, next to failing well. */
export function DegradationTable() {
  return (
    <div className="llm-table-wrap">
      <table className="llm-table sf-table">
        <thead>
          <tr>
            <th>When</th>
            <th>Failing badly</th>
            <th>Failing well</th>
          </tr>
        </thead>
        <tbody>
          {DEGRADE.map((r) => (
            <tr key={r[0]}>
              {r.map((cell) => (
                <td key={cell}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
