/** The paper used in the demo: things a fresher is really asked. [topic, question, options, right answer, marks] */
export const PAPER: [string, string, string[], number, number][] = [
  ['Aptitude', 'A train 180 m long passes a pole in 9 seconds. How fast is it going?', ['60 km/h', '72 km/h', '80 km/h', '90 km/h'], 1, 1],
  ['Aptitude', 'A shop marks a bag 40% above cost and gives a 20% discount. What is the profit?', ['8%', '12%', '16%', '20%'], 1, 1],
  ['Aptitude', 'Six people shake hands with each other once. How many handshakes is that?', ['12', '15', '30', '36'], 1, 1],
  ['Aptitude', 'A can finish a job in 12 days and B in 24. Working together, how many days do they need?', ['6', '8', '9', '18'], 1, 1],
  ['Programming', 'What is the average time to find a key in a hash map?', ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], 0, 1],
  ['Programming', 'Which structure does a function call stack use?', ['Queue', 'Stack', 'Heap', 'Linked list only'], 1, 1],
  ['Programming', 'In JavaScript, what does typeof null give?', ['"null"', '"undefined"', '"object"', '"number"'], 2, 1],
  ['Programming', 'Merge sort on n items needs how much time in the worst case?', ['O(n)', 'O(n log n)', 'O(n²)', 'O(log n)'], 1, 1],
  ['Programming', 'A binary search tree is filled with 1, 2, 3 … n in that order. How high does it get?', ['log n', 'n / 2', 'n', '√n'], 2, 2],
  ['Databases', 'Which clause filters groups after GROUP BY?', ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'], 1, 1],
  ['Databases', 'An index mostly makes which of these faster?', ['Inserting rows', 'Finding rows', 'Deleting tables', 'Taking backups'], 1, 1],
  ['Databases', 'Two transfers read the same balance and both write it back. What is this called?', ['Dirty read', 'Lost update', 'Deadlock', 'Phantom read'], 1, 2],
  ['Systems', 'What do two threads of one process share?', ['The stack', 'The registers', 'The heap', 'Nothing'], 2, 1],
  ['Systems', 'Which layer do TCP and UDP belong to?', ['Network', 'Transport', 'Session', 'Data link'], 1, 1],
  ['Systems', 'A web page answers with status 304. What does that mean?', ['Not found', 'Moved for good', 'Not changed, use your copy', 'Server error'], 2, 1],
];
