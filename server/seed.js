import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { User, Quiz } from './models/index.js';
import extra from './data/extra.js';
import more from './data/more.js';

// Difficulty of the 10 questions listed below for each quiz
const levels = ['EEEEEMMEEM', 'EEMEMEEEEM', 'EEEEEMEMEM', 'EEEEEMEEMM', 'EEMEMEMEEE'];
const names = { E: 'Easy', M: 'Medium', H: 'Hard' };
const parse = (line, level) => {
  const [text, ...options] = line.split('|');
  const explanation = options.pop();
  return { text, options, answer: 0, explanation, difficulty: names[level] };
};

// [question, options, index of correct option, explanation]
const data = [
  ['JavaScript Basics', 'JavaScript', 'Easy', [
    ['Which keyword declares a constant?', ['var', 'let', 'const', 'static'], 2, 'const bindings cannot be reassigned.'],
    ['What is typeof null?', ['"null"', '"object"', '"undefined"', '"boolean"'], 1, 'A long-standing quirk of the language.'],
    ['Which operator checks value and type?', ['==', '=', '===', '!='], 2, '=== compares without type coercion.'],
    ['Which method adds to the end of an array?', ['push', 'pop', 'shift', 'unshift'], 0, 'push appends items.'],
    ['What does map return?', ['The same array', 'A new array', 'A number', 'Nothing'], 1, 'map builds a new array from the results.'],
    ['Which value is falsy?', ['"0"', '[]', '0', '{}'], 2, 'The number 0 is falsy; non-empty strings, arrays and objects are truthy.'],
    ['What is a closure?', ['A function with access to its outer scope', 'A closed loop', 'A private class', 'A syntax error'], 0, 'Functions keep references to the scope where they were created.'],
    ['What does JSON.parse do?', ['Object to string', 'String to value', 'Copies a file', 'Validates HTML'], 1, 'It turns JSON text into a JavaScript value.'],
    ['What does await pause?', ['The whole program', 'The browser', 'The enclosing async function', 'All timers'], 2, 'Other code keeps running while the function waits.'],
    ['What does [1, 2, 3].filter(n => n > 1) return?', ['[1]', '[2, 3]', '2', 'true'], 1, 'filter keeps items that pass the test.']]],
  ['React.js Fundamentals', 'React', 'Medium', [
    ['Which hook holds local state?', ['useEffect', 'useState', 'useMemo', 'useId'], 1, 'useState returns a value and a setter.'],
    ['What helps React identify list items?', ['id attribute', 'ref', 'key', 'index.html'], 2, 'Stable keys guide reconciliation.'],
    ['Props are…', ['Read-only', 'Global', 'Mutable by the child', 'CSS rules'], 0, 'A component must not change its props.'],
    ['When does useEffect with [] run?', ['Every render', 'After mount', 'Never', 'Before render'], 1, 'No dependencies change after mount (Strict Mode repeats it in development).'],
    ['What shares data without prop drilling?', ['Fragments', 'Portals', 'Context', 'Keys'], 2, 'Context provides values to a subtree.'],
    ['What is JSX?', ['A database', 'A syntax extension for JavaScript', 'A CSS tool', 'A server'], 1, 'JSX describes UI and compiles to JavaScript calls.'],
    ['What triggers a re-render?', ['Changing a local variable', 'A state update', 'Adding a comment', 'Reading a ref'], 1, 'Setting new state schedules a render.'],
    ['Which hook keeps a mutable value without re-rendering?', ['useState', 'useRef', 'useEffect', 'useContext'], 1, 'Changing ref.current does not render.'],
    ['What does useMemo cache?', ['A computed value', 'The DOM', 'HTTP headers', 'Props names'], 0, 'It recomputes only when dependencies change.'],
    ['An input whose value comes from state is…', ['Uncontrolled', 'Controlled', 'Static', 'Portal'], 1, 'React state is its source of truth.']]],
  ['Node.js and Express', 'Backend', 'Medium', [
    ['Node.js is a…', ['Database', 'JavaScript runtime', 'CSS framework', 'Browser'], 1, 'It runs JavaScript outside the browser.'],
    ['Which file lists dependencies?', ['package.json', 'node.config', '.env', 'index.html'], 0, 'package.json records them.'],
    ['What passes control to the next middleware?', ['return', 'send()', 'next()', 'exit()'], 2, 'next() continues the chain.'],
    ['Which status means "Not Found"?', ['200', '401', '404', '500'], 2, '404 means the resource does not exist.'],
    ['What parses JSON request bodies?', ['express.json()', 'express.static()', 'express.Router()', 'app.listen()'], 0, 'It fills req.body.'],
    ['Which module reads files?', ['http', 'fs', 'url', 'os'], 1, 'fs is the file system module.'],
    ['What holds a route parameter like /users/:id?', ['req.query', 'req.body', 'req.params', 'req.headers'], 2, 'Named path segments appear in req.params.'],
    ['What does npm install do?', ['Starts the server', 'Installs dependencies', 'Deletes modules', 'Runs tests'], 1, 'It installs the packages listed in package.json.'],
    ['How many arguments does Express error middleware take?', ['2', '3', '4', '5'], 2, 'The signature is err, req, res, next.'],
    ['What lets Node handle many I/O tasks on one thread?', ['The event loop', 'CSS grid', 'A compiler', 'Cookies'], 0, 'Non-blocking I/O callbacks run through the event loop.']]],
  ['Python Basics', 'Python', 'Easy', [
    ['Which keyword defines a function?', ['func', 'def', 'function', 'lambda def'], 1, 'def starts a function definition.'],
    ['Which type is immutable?', ['list', 'dict', 'set', 'tuple'], 3, 'Tuples cannot be changed.'],
    ['What is 7 // 2?', ['3.5', '4', '3', '1'], 2, '// is floor division.'],
    ['How do you start a comment?', ['//', '#', '/*', '--'], 1, '# begins a comment.'],
    ['What does len([1, 2, 3]) return?', ['2', '3', '6', 'Error'], 1, 'len counts items.'],
    ['What does range(3) produce?', ['1, 2, 3', '0, 1, 2', '0, 1, 2, 3', '3'], 1, 'range stops before the end value.'],
    ['Which creates an empty dictionary?', ['[]', '()', '{}', 'set()'], 2, '{} is an empty dict.'],
    ['What is [10, 20, 30][-1]?', ['10', '20', '30', 'Error'], 2, 'Negative indexes count from the end.'],
    ['Which keyword handles an exception?', ['catch', 'except', 'rescue', 'error'], 1, 'Python uses try and except.'],
    ['What does [x * 2 for x in [1, 2]] give?', ['[2, 4]', '[1, 2, 1, 2]', '6', '(2, 4)'], 0, 'A list comprehension builds a new list.']]],
  ['Data Structures and Algorithms', 'DSA', 'Hard', [
    ['Which structure is LIFO?', ['Queue', 'Stack', 'Tree', 'Graph'], 1, 'Last in, first out.'],
    ['Binary search time complexity?', ['O(n)', 'O(log n)', 'O(n²)', 'O(1)'], 1, 'It halves the range each step.'],
    ['Which traversal of a BST is sorted?', ['Preorder', 'Postorder', 'Inorder', 'Level order'], 2, 'Inorder visits left, node, right.'],
    ['Worst case of quicksort?', ['O(n²)', 'O(n log n)', 'O(n)', 'O(log n)'], 0, 'Consistently bad pivots cause it.'],
    ['Average hash table lookup?', ['O(n)', 'O(log n)', 'O(1)', 'O(n log n)'], 2, 'Hashing jumps to the bucket.'],
    ['Which structure is FIFO?', ['Stack', 'Queue', 'Heap', 'Set'], 1, 'First in, first out.'],
    ['Merge sort worst-case time?', ['O(n)', 'O(n²)', 'O(n log n)', 'O(log n)'], 2, 'It splits in halves and merges linearly at each level.'],
    ['Which search needs sorted data?', ['Linear', 'Binary', 'Breadth-first', 'Depth-first'], 1, 'Binary search discards half using order.'],
    ['Which structure does breadth-first search use?', ['Stack', 'Queue', 'Hash only', 'Trie'], 1, 'A queue visits nodes level by level.'],
    ['Where is the smallest item in a min-heap?', ['A leaf', 'The root', 'The last index', 'Anywhere'], 1, 'Every parent is no larger than its children.']]],
];

await mongoose.connect(process.env.MONGO_URI);
await Quiz.deleteMany();
await Quiz.insertMany(data.map(([title, category, difficulty, qs], n) => ({
  title, category, difficulty, timeLimit: 300,
  questions: [
    ...qs.map(([text, options, answer, explanation], i) => ({ text, options, answer, explanation, difficulty: names[levels[n][i]] })),
    ...extra[title].map((line, i) => parse(line, 'EMMMMMHHHH'[i])),
    ...more[title].map((line, i) => parse(line, 'EEEEMMMMHH'[i])),
  ],
})));
for (const [name, email, password, role] of [
  ['Demo User', 'demo@quizverse.dev', 'Demo@123', 'user'],
  ['Admin', 'admin@quizverse.dev', 'Admin@123', 'admin'],
]) await User.updateOne({ email }, { name, role, password: await bcrypt.hash(password, 10) }, { upsert: true });
console.log('Seeded 5 quizzes, the demo user and the admin');
await mongoose.disconnect();
