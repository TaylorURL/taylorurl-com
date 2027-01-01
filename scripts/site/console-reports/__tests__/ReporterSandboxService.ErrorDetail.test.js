import { expect as check } from '../../../harness/CheckRunnerService.js'
import { collector } from '../ReporterSandboxService.js'

// React logs caught errors with `console.error(error)`; the report must use that error's own stack,
// not the frames of the logging call.
const announced = collector()
announced.from(
  'https://www.taylorurl.com/assets/index-abcd1234.js',
  'function announce() {\n' +
    '  var fault = new Error("Unexpected token \'=\'")\n' +
    "  fault.name = 'SyntaxError'\n" +
    '  fault.stack = "SyntaxError: Unexpected token \'=\'\\n    at https://www.taylorurl.com/assets/Particles-7f3a9c21.js:1:4096"\n' +
    '  console.error(fault)\n' +
    '}\n' +
    'announce()'
)
check(
  announced.posted.length === 1,
  'a boundary announced a failure and nothing was filed, so the reporter has gone quiet on the ' +
    'one path every caught error on the site comes through'
)
check(
  /Particles-7f3a9c21\.js/.test((announced.posted[0] || {}).stack || ''),
  'an error logged with its own stack was filed under the frames of the line that logged it, so ' +
    'a chunk that will not parse is reported as the announcement that reported it and whoever ' +
    'reads the ticket is given no file at all'
)

// React reports a recovered render as an error whose `cause` holds the real fault; the report must
// include that chain.
const recovered = collector()
const fault = new Error("Unexpected token '='")
fault.name = 'SyntaxError'
fault.stack =
  "SyntaxError: Unexpected token '='\n    at https://www.taylorurl.com/assets/Particles-7f3a9c21.js:1:4096"
const recovery = new Error(
  'There was an error during concurrent rendering but React was able to recover by instead ' +
    'synchronously rendering the entire root.',
  { cause: fault }
)
recovery.stack =
  'Error: There was an error during concurrent rendering\n' +
  '    at https://www.taylorurl.com/assets/index-abcd1234.js:9:124242\n' +
  '    at MessagePort.Oe (https://www.taylorurl.com/assets/index-abcd1234.js:2:2543)'
recovered.throws({ message: recovery.message, error: recovery })
check(
  recovered.posted.length === 1,
  'React reported a render it recovered from and nothing was filed, so an error the reader did ' +
    'meet can reach the page as a recovery notice and go unreported'
)
check(
  /Particles-7f3a9c21\.js/.test((recovered.posted[0] || {}).stack || ''),
  'an error raised about another error was filed without the chain under it, so the report is a ' +
    'scheduler frame and a paragraph about rendering with no page, component or file in it'
)
