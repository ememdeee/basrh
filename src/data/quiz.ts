// The five questions before the contact form. The page and the Telegram message both read this list,
// so change a question or an answer here and it changes everywhere.
export type Question = { short: string; ask: string; note?: string; options: string[] };

export const quiz: Question[] = [
  { short: 'Needs', ask: 'What do you need?', options: ['A new website', 'A redesign', 'A faster website', 'A web app', 'Ongoing front-end help', 'Not sure yet'] },
  { short: 'Who', ask: 'Who is it for?', options: ['My own business', 'The company I work for', 'A client of my agency', 'A startup, not live yet', 'A personal project'] },
  { short: 'Revenue', ask: 'What does the business make in a year?', note: 'In US dollars. A rough guess is fine.', options: ['Nothing yet', 'Under $100k', '$100k to $500k', '$500k to $2M', 'Over $2M', 'Rather not say'] },
  { short: 'Budget', ask: 'What can you spend on this?', note: 'In US dollars.', options: ['Under $1k', '$1k to $3k', '$3k to $10k', 'Over $10k', 'I need a quote first'] },
  { short: 'Timing', ask: 'When should it be live?', options: ['As soon as possible', 'Within a month', 'In 1 to 3 months', 'No rush'] },
];

export const limits = { name: 80, reply: 120, message: 1500 };
