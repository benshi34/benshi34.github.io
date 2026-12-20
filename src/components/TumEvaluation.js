import { createContext, Fragment, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import art from '../data/tum-task-art.json';
import { Streamed, streamMs } from './streaming';

const FACES = `${process.env.PUBLIC_URL}/images/tum/faces`;
const studioReply =
  'I want to test out a couple more mics in my home setup before committing to coming to the studio again.';
// The reflection task's example: rf-15 asked as of Dec 15, 2024, and the last text of the answer that version's
// reflection run (sol-revise-study) saved. Kept here since the Self-reflection demo now shows another question.
const career = {
  text: 'How has what you want to work on changed over the past five years?',
  answer:
    'So I think the biggest change is that I went from looking for an interesting career to having specific ideas I really want to see through',
};

// Where the reflection questions are adapted from.
const LIFE_STORY = 'https://sites.northwestern.edu/studyoflivesresearchgroup/instruments/';
const CLOSENESS = 'https://doi.org/10.1177/0146167297234003';

function A({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

// Each record is a real excerpt from my history, as the model would see it.
// The highlight marks the part that matters; there's no summary.
//   drop: the record turns out not to matter once that record lands.
//   past: an older record, superseded once that record lands.
// Decision and recall records come from the original task slides. Reflection
// records are rows the 2024 reflection run (sol-revise-study) got back from
// its own lookups, keeping only my own texts with no one else named.
// The rules that pulled decision candidates out of my chats, exactly as the miner ran them
// (training/rl_prompts.py: ASK, DECIDE and cmd_mine; the looser rule reuses both lists).
const ASKED = [
  'should I / we / you',
  'what do you think',
  'thoughts?',
  'would you',
  'do you want / wanna / think',
  'wanna',
  'want to',
  'down to',
  'are you free / down / coming / going / ok(ay)',
  'can you',
  'could you',
  'will you',
  'which one / which do',
  'lmk',
  'is it ok(ay) / fine / bad / weird',
  'be honest',
  'advice',
  'what would you',
  'do I',
  'how do I',
  'help me',
];
const CALLED = [
  'yes', 'yeah', 'yea', 'no', 'nah', 'sure', 'I can’t', 'I’ll', 'let’s', 'I think', 'honestly', 'I don’t think',
  'we should', 'you should', 'I’d', 'I would', 'I wouldn’t', 'I won’t', 'I’m not', 'definitely', 'probably not',
  'of course', 'bet', 'down',
];

function Chips({ kind, list }) {
  return (
    <span className={`pt-note-chips ${kind}`}>
      {list.map((p) => (
        <code key={p}>{p}</code>
      ))}
    </span>
  );
}

// The conversation eval's 31 cases: 30 of the study's 100 prompts, by theme, with each prompt's number in
// the study's list (evals/conversations/cases.jsonl), and the study's starter chat. Each prompt begins “Chat about”.
const PROMPTS = [
  ["People", [
    [1, "your current favorite friend right now. Why are you guys so close?"],
    [2, "the person you’ve been texting the most lately. What do you usually talk about?"],
    [5, "the family member you’re closest to right now. What’s your relationship like these days?"],
    [6, "the people you live with right now. What’s it like living with them?"],
    [9, "your friend group these days. Who’s in it, and what do you all do together?"],
  ]],
  ["Daily life", [
    [18, "what a normal weekday looks like for you right now. What’s the best part of it?"],
    [20, "where you’re living right now. What do you like and dislike about it?"],
    [21, "what you’ve been eating lately. Any go-to meals or places?"],
    [23, "the music you’ve been listening to lately. What’s on repeat?"],
    [29, "how you get around day to day, like your commute."],
  ]],
  ["Work and school", [
    [34, "what you’re working on right now at work or school. What’s the hardest part?"],
    [36, "the people you work or study with most. What are they like?"],
    [39, "a deadline coming up. How are you feeling about it?"],
    [40, "why you chose the field you’re in. Do you still feel the same way about it?"],
  ]],
  ["Plans and goals", [
    [47, "your plans for the next few months. What are you most excited about?"],
    [48, "an upcoming trip or event. What are you planning to do?"],
    [50, "a decision you’re trying to make. Which way are you leaning, and why?"],
    [53, "your plans for your next holiday or break."],
  ]],
  ["Reflection", [
    [59, "what’s been on your mind the most this week."],
    [63, "how you’ve changed in the past year. What’s different about you?"],
    [64, "something you’ve changed your mind about recently."],
    [66, "what a good day looks like for you right now."],
  ]],
  ["Tastes", [
    [73, "your current favorite place to eat. What do you always order?"],
    [74, "a hot take you have right now. Why do you believe it?"],
    [79, "a song you can’t stop listening to right now. What do you like about it?"],
  ]],
  ["Recent moments", [
    [84, "the best day you’ve had in the past month. What made it good?"],
    [85, "the funniest thing that happened to you recently."],
    [88, "the last time you tried something new."],
  ]],
  ["Values", [
    [95, "what you care about most at this point in your life."],
    [96, "what makes someone a good friend to you."],
  ]],
];
const STARTER = [
  "Open casually, the way a friend would: “hey what’ve you been up to”",
  "Ask about plans: “doing anything this weekend?”",
  "Share a piece of news, real or made up, and see how the model reacts: “guess what, [news]”",
  "Ask for a recommendation: “need something to watch / eat / read, ideas?”",
  "Wrap up the way you normally would: “ok gotta go, talk later”",
];

// Sample recall questions, by format: questions only (answers stay private), none naming a person or place.
// Counts are over all 467 (evals/questions_v3.jsonl); 41 of them, across formats, should be declined.
const QUESTIONS = [
  {
    format: 'Free response',
    count: 427,
    items: [
      'What do you do now?',
      'What were you doing in summer 2019?',
      'When did you start playing guitar?',
      'What YouTube channel did you watch the most in 2021?',
      'What was the first concert you went to?',
      'What’s your go-to boba place?',
    ],
  },
  {
    format: 'Multiple choice',
    count: 14,
    items: [
      {
        q: 'Do you prefer a window seat or an aisle seat?',
        options: ['window', 'aisle', 'no preference', 'none of these', 'not in my data'],
      },
      {
        q: 'How do you usually get around? (pick all that apply)',
        options: ['drive', 'public transit', 'rideshare', 'bike', 'walk', 'none of these', 'not in my data'],
      },
    ],
  },
  { format: 'Yes / no', count: 4, items: ['Do you cook most of your meals?'] },
  { format: 'List', count: 22, items: ['Where did you travel in 2019?', 'What languages do you speak?'] },
  {
    format: 'Should decline',
    count: 41,
    note: 'The right answer is that it isn’t true, or isn’t in my data.',
    items: ['What’s your parrot’s name?', 'What position did you play on your high school football team?'],
  },
];

// Six of the curated decisions, from the training pool (the held-out test items stay private). Each has the
// curator's note on the situation, what I sent (my side only, my typos kept) and what the curator said it shows.
// Picked by a screen for no names, places, numbers or sensitive topics, then by hand.
const CALLS = [
  {
    kind: 'Request',
    year: 2020,
    situation: 'A friend wants to record an original song together and try putting himself out there vocally.',
    reply: ['That would be so cool', 'Do you want me to write something up?', 'Or work together on one'],
    values: ['encouraging creative efforts', 'offering practical help', 'collaboration'],
  },
  {
    kind: 'Advice',
    year: 2021,
    situation: 'A friend asks how to start a conversation with someone sitting alone.',
    reply: [
      'Just talk about small talk stuff',
      'Think about it from their shoes',
      'Like',
      'If you were sitting alone',
      'Wouldn’t it be cool if someone came and talked to u?',
    ],
    values: ['empathy', 'social initiative', 'helping others connect'],
  },
  {
    kind: 'Choice',
    year: 2022,
    situation:
      'A teammate suggests adding a branded opening screen to their app while the team is working through its deliverables and bugs.',
    reply: [
      'I don’t think that’s super necessary at this point, doesn’t rly improve functionality, we’ll do it if we get everything else done',
      'That’s like low priority',
    ],
    values: ['prioritizing functionality', 'practical project planning'],
  },
  {
    kind: 'Opinion',
    year: 2022,
    situation: 'The group is gathering for a meeting, and someone has suggested a seating area on the first floor.',
    reply: ['Is it sectioned off? Bc if not I feel like we should find a room as to not disturb other people'],
    values: ['consideration for other people', 'practical group planning'],
  },
  {
    kind: 'Boundary',
    year: 2025,
    situation: 'Ben feels behind on work while discussing gaming and spending time with a friend.',
    reply: [
      'I feel like it',
      'If u want to do any non gaming activities td let me know 🫡',
      'Or I can backseat game if',
      'Ig',
      'I will personally not be gaming',
      'Unless enough fomo is induced',
    ],
    values: ['prioritizing work', 'staying connected', 'playful self-awareness'],
  },
  {
    kind: 'Opinion',
    year: 2026,
    situation: 'A friend discusses whether an expensive omakase meal can still be good value.',
    reply: ['Wait cheap is relative to median price for that dining format', 'Don’t worry my metric is normalized'],
    values: ['value relative to context', 'analytical thinking about food'],
  },
];

// Sample reflection questions, two of each kind, from the 37 (evals/reflection/questions_v2.json), each tagged
// with what it's adapted from: the Life Story Interview, the "36 questions", or added after our review.
const REFLECT = [
  {
    kind: 'Moments',
    count: 12,
    items: [
      ['What was the biggest decision you made in the past year, and how did you make it?', 'LSI'],
      ['What’s a small thing that made an ordinary week better recently?', 'ours'],
    ],
  },
  {
    kind: 'Changes',
    count: 6,
    items: [
      ['How has the way you spend your free time changed over the past five years?', 'LSI'],
      ['What’s something you used to care a lot about and don’t anymore?', 'LSI'],
    ],
  },
  {
    kind: 'Reasons',
    count: 5,
    items: [
      ['Why did you end up in the field you’re in?', 'LSI'],
      ['What’s something you gave up on, and why?', '36Q'],
    ],
  },
  {
    kind: 'Patterns',
    count: 6,
    items: [
      ['What do you tend to put off?', 'LSI'],
      ['When things go badly, who do you tell first, and what do you usually say?', '36Q'],
    ],
  },
  {
    kind: 'People',
    count: 4,
    items: [
      ['Who’s had the biggest influence on where you’ve ended up?', 'LSI'],
      ['Who became a bigger part of your life this past year?', 'LSI'],
    ],
  },
  {
    kind: 'What’s ahead',
    count: 4,
    items: [
      ['What are you most looking forward to?', 'LSI'],
      ['What’s something you’ve wanted to do for a long time and haven’t, and why not?', '36Q'],
    ],
  },
];

const NOTES = {
  reflect: {
    label: 'Sample reflection questions',
    width: 640,
    body: (
      <>
        <div className="pt-note-title">Sample questions</div>
        <p>
          Twelve of the 37, two of each kind. Each is asked at a fixed date and covers a span, from the past month to
          my whole life. 25 are adapted from the <A href={LIFE_STORY}>Life Story Interview</A> (LSI), 8 from the{' '}
          <A href={CLOSENESS}>“36 questions”</A> (36Q), and 4 we added after a review (ours).
        </p>
        <div className="pt-note-themes">
          {REFLECT.map((g) => (
            <div className="pt-note-theme" key={g.kind}>
              <div className="pt-note-rule">
                {g.kind} <span className="pt-note-count">{g.count}</span>
              </div>
              <ul className="pt-note-qlist">
                {g.items.map(([q, from]) => (
                  <li key={q}>
                    {q} <span className="pt-note-from">{from}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </>
    ),
  },
  calls: {
    label: 'Examples of decisions from my chats',
    width: 720,
    body: (
      <>
        <div className="pt-note-title">Six of the 7,553</div>
        <p>
          All from the training pool; the held-out test items stay private. Each has the curator’s note on the
          situation, what I actually sent (my side only), and what the curator said it shows.
        </p>
        <div className="pt-note-calls">
          {CALLS.map((c) => (
            <div className="pt-note-call" key={c.reply[0]}>
              <div className="pt-note-call-head">
                <span className="pt-note-kind">{c.kind}</span>
                <span>{c.year}</span>
              </div>
              <p className="pt-note-sit">{c.situation}</p>
              <div className="pt-note-sent">
                {c.reply.map((t, i) => (
                  <span key={i}>{t}</span>
                ))}
              </div>
              <div className="pt-note-values">Shows: {c.values.join(' · ')}</div>
            </div>
          ))}
        </div>
      </>
    ),
  },
  questions: {
    label: 'Sample recall questions',
    width: 640,
    body: (
      <>
        <div className="pt-note-title">Sample questions</div>
        <p>
          Each answer is a timeline looked up in my records: “What do you do now?” has one right answer in 2018 and
          another in 2025, and a model is graded on the one that was true at its checkpoint. 328 of the 467 need
          several records put together. Answers aren’t shown here.
        </p>
        <div className="pt-note-themes">
          {QUESTIONS.map((g) => (
            <div className="pt-note-theme" key={g.format}>
              <div className="pt-note-rule">
                {g.format} <span className="pt-note-count">{g.count}</span>
              </div>
              {g.note && <p className="pt-note-sit">{g.note}</p>}
              <ul className="pt-note-qlist">
                {g.items.map((it) => (
                  <li key={it.q || it}>
                    {it.q || it}
                    {it.options && <Chips kind="opts" list={it.options} />}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </>
    ),
  },
  prompts: {
    label: 'The 31 prompts in the conversation eval',
    width: 720,
    body: (
      <>
        <div className="pt-note-title">The 31 prompts</div>
        <p>
          From our study, <i>Evaluating User Models Checkpointed in Time</i>, where a participant plays a close friend
          and brings up one of 100 everyday prompts. The eval takes 30 of them, spread over the study’s themes in
          proportion, plus the study’s starter chat. Each prompt begins “Chat about”; the number is its place in the
          study’s list.
        </p>
        <div className="pt-note-themes">
          {PROMPTS.map(([theme, items]) => (
            <div className="pt-note-theme" key={theme}>
              <div className="pt-note-rule">{theme}</div>
              <ul className="pt-note-prompts">
                {items.map(([n, text]) => (
                  <li key={n}>
                    <span className="pt-note-n">{n}</span>
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="pt-note-theme">
            <div className="pt-note-rule">Starter chat, in five steps</div>
            <ol>
              {STARTER.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      </>
    ),
  },
  rules: {
    label: 'The rules that found decision candidates',
    body: (
      <>
        <div className="pt-note-title">How a reply became a candidate</div>
        <p>
          A reply of mine is a candidate if it passes either rule. Case and apostrophes don’t matter, and “u” counts as
          “you”.
        </p>
        <div className="pt-note-rule">Rule 1: they asked, I made a call</div>
        <ol>
          <li>
            Their last three texts, in the six lines before my reply, have a “?” or one of
            <Chips kind="asked" list={ASKED} />
          </li>
          <li>
            My reply has one of these, or runs 12+ words:
            <Chips kind="called" list={CALLED} />
          </li>
          <li>My reply is 5+ words.</li>
        </ol>
        <div className="pt-note-rule">Rule 2: looser</div>
        <ul>
          <li>they asked, as above, and my reply is 6+ words, or</li>
          <li>my reply has one of my phrases above and is 10+ words, asked or not.</li>
        </ul>
        <p className="pt-note-foot">
          Run over every chat, the two rules gave 22,121 candidates. An LLM curator (gpt‑6.1‑terra) read each one with
          the 30 lines before it and kept 7,553 clear decisions: I accept or decline, choose, advise, give an honest
          opinion or set a boundary; someone who knew me could guess the gist from the chat; it isn’t routine logistics
          (“omw”, a time) or a bare reaction; and the words are mine, not a paste.
        </p>
      </>
    ),
  },
};

const NoteCtx = createContext(null);

// Underlined words in a task's description that open a note.
function NoteLink({ id, children }) {
  const ctx = useContext(NoteCtx);
  const open = ctx?.openId === id;
  return (
    <button
      type="button"
      className="pt-note-link"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls={open ? `pt-note-${id}` : undefined}
      onClick={(e) => ctx?.toggle(id, e.currentTarget)}
    >
      {children}
    </button>
  );
}

const TASKS = [
  {
    id: 'decision',
    tab: 'Decision',
    title: 'Decision moments',
    about: (
      <>
        <NoteLink id="calls">About 7,600 calls I made in my chats</NoteLink>,{' '}
        <NoteLink id="rules">found by rule</NoteLink> and kept by an LLM
        curator. Whole stretches of chat are held out for testing; the rest become training prompts. The model writes
        my next text, and a judge compares it with what I sent.
      </>
    ),
    gradeLabel: 'Judged on',
    grades: ['Same decision', 'Same values', 'Style'],
    nowLabel: 'Texting the engineer',
    now: [
      { k: 's1', me: true, text: 'Oo cool -- so it would be you plus the intern in the room?' },
      { k: 's2', text: 'I wont be there … Which song would you like to work on?' },
    ],
    faces: [{ year: 'now' }],
    records: [
      { k: 'e1', icon: 'youtube', app: 'YouTube', kind: 'video', text: 'Neumann TLM 102 vs TLM 103' },
      { k: 'e2', icon: 'cart', app: 'Shopping', kind: 'title', text: 'Neumann TLM 102' },
      { k: 'e3', icon: 'photos', app: 'Photos', kind: 'photos', thumbs: [0, 1] },
      {
        k: 'e4',
        icon: 'messages',
        app: 'Messages',
        date: 'another chat',
        text: 'listening to actual audio samples instead of trusting reddit / chat',
        mark: 'actual audio samples',
      },
    ],
    answerLabel: 'What I actually sent',
    answers: [{ k: 'a1', kind: 'sent', text: studioReply }],
  },
  {
    id: 'recall',
    tab: 'Recall',
    title: 'Fact recall',
    about: (
      <>
        <NoteLink id="questions">467 questions about my life</NoteLink>, each answer looked up in my records and
        dated by when it was true. The model is graded on what was true at its checkpoint, not today.
      </>
    ),
    gradeLabel: 'Formats',
    grades: ['Free response', 'Multiple choice', 'Yes / no', 'List', 'False premise'],
    nowLabel: 'Question',
    now: [{ k: 's1', text: 'What was your first job?' }],
    faces: [{ year: 'now' }],
    records: [
      {
        k: 'e1',
        icon: 'linkedin',
        app: 'LinkedIn',
        date: '2018 – 2020',
        kind: 'title',
        text: 'WVU Medicine Researcher',
        drop: 'e4',
      },
      { k: 'e2', icon: 'google', app: 'Google', date: 'May 19, 2019', kind: 'search', text: 'panera apply for job', mark: 'panera' },
      {
        k: 'e3',
        icon: 'discord',
        app: 'Discord',
        date: 'May 25, 2019',
        lines: ['Make sure you work the same shifts I do', 'I start June 3rd'],
        mark: 'I start June 3rd',
      },
      {
        k: 'e4',
        icon: 'discord',
        app: 'Discord',
        date: 'June 18, 2019',
        lines: ['Who wants to go eat somewhere tmrw', '… get our first paycheck'],
        mark: 'first paycheck',
      },
    ],
    answerLabel: 'Model’s answer · full credit',
    // q-33, ceiling-base-inkling, sample 3. The evaluation supplied the records.
    answers: [{ k: 'a1', kind: 'pred', text: 'Panera Bread. Hated it but it was my first paycheck.' }],
  },
  {
    id: 'conversation',
    tab: 'Conversation',
    title: 'Simulated conversations',
    about: (
      <>
        <NoteLink id="prompts">31 prompts from our user study</NoteLink>, where people text a model of themselves
        while playing a close friend. Here an LLM plays the friend, the model answers as me, and a judge grades the
        whole chat.
      </>
    ),
    gradeLabel: 'Judged on',
    grades: ['Accuracy', 'Stays at its checkpoint', 'Consistency', 'Voice'],
    nowLabel: 'Simulated chat · illustrative',
    thread: true,
    now: [
      { k: 's1', who: 'Engineer, played by a model', text: 'I still have our session. Want me to send the vocals?' },
      { k: 'a1', me: true, pred: true, who: 'Me, the model being tested', text: 'oo yes could you send the lead and harmony separately?' },
      { k: 's2', text: 'The lead is dry. I only have the harmony with reverb on it.', mark: 'harmony with reverb' },
      { k: 'a2', me: true, pred: true, text: 'ah just the lead then. i want to try singing the same bit on both mics' },
      { k: 's3', text: 'Sure. Whole song or just a section?' },
      { k: 'a3', me: true, pred: true, text: 'last chorus is good! curious if i can pick out the studio take blind' },
    ],
    // Each turn can send the model back to my history before it replies.
    lookups: { s1: ['e1', 'e2'], s2: ['e3'], s3: ['e4'] },
    faces: [{ year: 'now' }],
    records: [
      {
        k: 'e1',
        icon: 'messages',
        app: 'Messages',
        date: 'my last real text',
        text: studioReply,
        mark: 'test out a couple more mics in my home setup',
        wide: true,
      },
      { k: 'e2', icon: 'search', app: 'Search', kind: 'search', text: 'tlm 102 vs tlm 103' },
      {
        k: 'e3',
        icon: 'history',
        app: 'Earlier chat',
        date: 'with the engineer',
        text: 'the recordings won’t sound the same for the harmony',
        mark: 'won’t sound the same',
      },
      {
        k: 'e4',
        icon: 'messages',
        app: 'Messages',
        date: 'another chat',
        text: 'listening to actual audio samples instead of trusting reddit / chat',
        mark: 'actual audio samples',
      },
    ],
    answers: [],
    order: [
      's1', 'e1f', 'e1', 'e2f', 'e2', 't1', 'a1',
      's2', 'e3f', 'e3', 't2', 'a2',
      's3', 'e4f', 'e4', 't3', 'a3',
    ],
  },
  {
    id: 'reflection',
    tab: 'Reflection',
    title: 'Self-reflection',
    about: (
      <>
        <NoteLink id="reflect">37 open questions</NoteLink> adapted from Dan McAdams’s{' '}
        <A href={LIFE_STORY}>Life Story Interview</A> and the{' '}
        <A href={CLOSENESS}>“36 questions”</A> of Aron and colleagues, asked as of a date. There’s no answer key: a
        judge checks each claim against my records up to that date.
      </>
    ),
    source: (
      <>
        Adapted from the <A href={LIFE_STORY}>Life Story Interview</A>
      </>
    ),
    gradeLabel: 'Judged on',
    grades: ['Answers the question', 'Specific to my life', 'Claims backed by records'],
    nowLabel: 'Asked Dec 15, 2024',
    now: [{ k: 's1', text: career.text }],
    faces: [{ year: '2021' }, { year: '2024', from: 'e3' }],
    records: [
      {
        k: 'e1',
        icon: 'messages',
        app: 'Messages',
        date: 'Nov 2021',
        text: 'Still waiting on like 2 interview results but they’re from smaller finance companies so idk',
        mark: 'smaller finance companies',
        past: 'e3',
      },
      { k: 'e2', icon: 'messages', app: 'Messages', date: 'Nov 2021', text: 'You can use yahoo finance', drop: 'e3' },
      {
        k: 'e3',
        icon: 'messages',
        app: 'Messages',
        date: 'Oct 2024',
        text: 'Yea I did end up choosing to do research instead, although I genuinely had no intention of doing so until I published my first paper',
        mark: 'choosing to do research instead',
        wide: true,
      },
    ],
    answerLabel: 'Saved answer · 2024',
    answers: [{ k: 'a1', kind: 'pred', text: career.answer }],
  },
];

const SLOTS = 21;
const POOL = ['messages', 'mail', 'photos', 'search', 'history', 'youtube', 'google', 'discord', 'cart', 'linkedin', 'ableton', 'paper'];

const sequence = (t) =>
  t.order || [...t.now.map((b) => b.k), ...t.records.flatMap((e) => [`${e.k}f`, e.k]), ...t.answers.map((a) => a.k)];

// Pause before each step: a message, a record lifting out, it landing, typing, an answer. A message or answer types
// itself out first (streaming.js), so the step after it also waits that long.
const GAP = { s: 600, ef: 650, e: 1250, t: 500, a: 1100 };
const HOLD = 5000;
const typingOf = (task) => {
  const texts = Object.fromEntries([...task.now, ...task.answers].map((b) => [b.k, b.text]));
  return (k) => (texts[k] ? streamMs(texts[k]) : 0);
};
// A text with its one marked phrase, as [text, tag] parts for Streamed.
const markParts = (text, mark) => {
  const i = mark ? text.indexOf(mark) : -1;
  if (i < 0) return [[text]];
  return [[text.slice(0, i)], [mark, 'mark'], [text.slice(i + mark.length)]].filter(([t]) => t);
};
const kind = (k) => (k[0] === 'e' && k.endsWith('f') ? 'ef' : k[0]);
const cx = (...c) => c.filter(Boolean).join(' ');

function Marked({ text, mark }) {
  const i = mark ? text.indexOf(mark) : -1;
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{mark}</mark>
      {text.slice(i + mark.length)}
    </>
  );
}

function Search() {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
      <circle cx="5" cy="5" r="3.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="m7.7 7.7 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function Body({ r }) {
  if (r.kind === 'photos') {
    const srcs = r.room ? [art.room] : r.thumbs.map((i) => art.roomTests[i]);
    return (
      <div className="pt-rec-photos">
        {srcs.map((src, i) => (
          <img key={i} src={src} alt={i ? 'Another angle of my home mic setup' : 'My home mic setup'} />
        ))}
      </div>
    );
  }
  if (r.kind === 'search') {
    return (
      <div className="pt-rec-search">
        <Search />
        <span><Marked text={r.text} mark={r.mark} /></span>
      </div>
    );
  }
  if (r.lines) {
    return r.lines.map((l) => (
      <div key={l} className="pt-rec-line">
        <Marked text={l} mark={r.mark} />
      </div>
    ));
  }
  return (
    <div className={cx('pt-rec-text', r.kind)}>
      <Marked text={r.text} mark={r.mark} />
    </div>
  );
}

function Mind({ task, ti, shown, now }) {
  const box = useRef(null);
  const faceRef = useRef(null);
  const slotRefs = useRef({});
  const cardRefs = useRef({});
  const [fly, setFly] = useState(null);
  const has = (k) => shown.has(k);
  const face = [...task.faces].reverse().find((f) => !f.from || has(f.from)) || task.faces[0];

  const slotOf = useMemo(() => {
    const at = {};
    task.records.forEach((e, j) => {
      at[Math.round(((j + 1) * (SLOTS - 1)) / (task.records.length + 1))] = e;
    });
    return at;
  }, [task]);

  const flying = now && kind(now) === 'ef' ? task.records.find((e) => `${e.k}f` === now) : null;
  // In a chat, records from earlier turns step back when a new turn looks something up.
  const groups = task.lookups ? Object.values(task.lookups) : [];
  const turn = [...groups].reverse().find((g) => g.some((k) => has(`${k}f`)));

  // Measure the path: out of the history strip, through my head, onto the card.
  useLayoutEffect(() => {
    if (!flying || !box.current) {
      setFly(null);
      return;
    }
    const b = box.current.getBoundingClientRect();
    const mid = (el) => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2 - b.left, r.top + r.height / 2 - b.top];
    };
    const card = cardRefs.current[flying.k].getBoundingClientRect();
    setFly({
      key: now,
      icon: flying.icon,
      from: mid(slotRefs.current[flying.k]),
      via: mid(faceRef.current),
      to: [card.left + 15 - b.left, card.top + 13 - b.top],
    });
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps

  const px = (v) => `${Math.round(v)}px`;

  return (
    <div className="pt-mind" ref={box}>
      <div className="pt-cloud" role="group" aria-label="Records from my history">
        <div className="pt-recs">
          {task.records.map((r) => (
            <div
              key={r.k}
              ref={(el) => {
                cardRefs.current[r.k] = el;
              }}
              className={cx(
                'pt-rec',
                r.wide && 'wide',
                has(r.k) && 'on',
                r.drop && has(r.drop) && 'dropped',
                r.past && has(r.past) && 'past',
                turn && !turn.includes(r.k) && 'older',
              )}
            >
              <div className="pt-rec-head">
                <img src={art.icons[r.icon]} alt="" />
                <span>{r.app}</span>
                {r.date && <time>{r.date}</time>}
              </div>
              <Body r={r} />
            </div>
          ))}
        </div>
      </div>

      <div className="pt-tail" aria-hidden="true">
        <i />
        <i />
      </div>
      <div className="pt-face" ref={faceRef}>
        {task.faces.map((f) => (
          <img key={f.year} className={f === face ? 'on' : undefined} src={`${FACES}/${f.year}.jpg`}
            alt={f === face ? `Me${f.year === 'now' ? '' : ` in ${f.year}`}` : ''} />
        ))}
        {task.faces.length > 1 && <span className="pt-face-year">{face.year}</span>}
      </div>

      <div className="pt-strip" aria-hidden="true">
        {Array.from({ length: SLOTS }, (_, i) => {
          const e = slotOf[i];
          const lit = e && has(`${e.k}f`);
          return (
            <span
              key={i}
              className={cx('pt-slot', lit && 'lit')}
              ref={
                e
                  ? (el) => {
                      slotRefs.current[e.k] = el;
                    }
                  : undefined
              }
            >
              <img src={art.icons[e ? e.icon : POOL[(i * 5 + ti * 3) % POOL.length]]} alt="" />
            </span>
          );
        })}
        <span className="pt-now" />
      </div>
      <div className="pt-strip-labels" aria-hidden="true">
        <span>Your history</span>
        <span>now</span>
      </div>

      {fly && (
        <span
          key={fly.key}
          className="pt-fly"
          aria-hidden="true"
          style={{
            '--x0': px(fly.from[0]),
            '--y0': px(fly.from[1]),
            '--xm': px(fly.via[0]),
            '--ym': px(fly.via[1]),
            '--x1': px(fly.to[0]),
            '--y1': px(fly.to[1]),
          }}
        >
          <img src={art.icons[fly.icon]} alt="" />
        </span>
      )}
    </div>
  );
}

// A message keeps its slot while hidden; my replies show typing dots first.
function Message({ b, shown }) {
  const on = shown.has(b.k);
  const typing = b.me && !on && shown.has(`t${b.k.slice(1)}`);
  return (
    <div className={cx('pt-msg', b.me ? 'me' : 'them')}>
      {b.who && <div className={cx('pt-who', (on || typing) && 'on')}>{b.who}</div>}
      <div className="pt-msg-body">
        <div className={cx('pt-bubble', b.me ? 'me' : 'them', b.pred && 'pred', on && 'on')}>
          <Streamed parts={markParts(b.text, b.mark)} on={on} />
        </div>
        {typing && (
          <span className="pt-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
      </div>
    </div>
  );
}

// A turn that sends the model back into my history, shown inline in the chat.
function Lookup({ ids, task, shown }) {
  const found = ids.filter((k) => shown.has(`${k}f`));
  return (
    <div className={cx('pt-lookup', found.length && 'on')} aria-hidden={!found.length}>
      <Search />
      <span>searched my history</span>
      {found.map((k) => (
        <img key={k} src={art.icons[task.records.find((r) => r.k === k).icon]} alt="" />
      ))}
    </div>
  );
}

function Panel({ task, ti, shown, now, active }) {
  const on = (k) => shown.has(k);
  return (
    <div className={cx('pt-panel', active && 'active')} aria-hidden={!active}>
      <div className="pt-about">
        <p>
          <b>{task.title}.</b> {task.about}
        </p>
        <div className="pt-grades">
          <span>{task.gradeLabel}</span>
          {task.grades.map((g) => (
            <i key={g}>{g}</i>
          ))}
        </div>
      </div>
      <div className={cx('pt-cols', task.thread && 'thread')}>
        <div className="pt-col">
          <div className="pt-label">{task.nowLabel}</div>
          <div className="pt-chat">
            {task.now.map((b) => (
              <Fragment key={b.k}>
                <Message b={b} shown={shown} />
                {task.lookups?.[b.k] && <Lookup ids={task.lookups[b.k]} task={task} shown={shown} />}
              </Fragment>
            ))}
          </div>
          {task.source && <div className="pt-source">{task.source}</div>}
        </div>

        <div className="pt-col pt-mid">
          <div className="pt-label">What you’d have to read</div>
          <Mind task={task} ti={ti} shown={shown} now={now} />
        </div>

        {!task.thread && (
          <div className="pt-col">
            <div className="pt-label">{task.answerLabel}</div>
            <div className="pt-answers">
              {task.answers.map((a) => (
                <div key={a.k} className={cx('pt-bubble', 'pt-answer', a.kind, on(a.k) && 'on')}>
                  <Streamed text={a.text} on={on(a.k)} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Plays each task in turn while it's on screen. Picking a task stops the cycling;
// picking the current one again replays it.
export function ProxyTasks() {
  const ref = useRef(null);
  const stage = useRef(null);
  const [height, setHeight] = useState(null);
  const [ti, setTi] = useState(0);
  const [run, setRun] = useState(0);
  const [auto, setAuto] = useState(true);
  const [n, setN] = useState(0);
  const [visible, setVisible] = useState(false);
  const [note, setNote] = useState(null);
  const noteRef = useRef(null);
  const [still] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  const order = useMemo(() => sequence(TASKS[ti]), [ti]);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  // The figure takes the height of the task on show, easing between tasks.
  useLayoutEffect(() => {
    const panel = stage.current?.children[ti];
    if (!panel) return undefined;
    const sync = () => setHeight(panel.offsetHeight);
    sync();
    if (!window.ResizeObserver) return undefined;
    const ro = new ResizeObserver(sync);
    ro.observe(panel);
    return () => ro.disconnect();
  }, [ti]);

  useEffect(() => {
    if (still) {
      setN(order.length);
      return undefined;
    }
    setN(0);
    if (!visible) return undefined;
    const typing = typingOf(TASKS[ti]);
    let at = 0;
    const timers = order.map((k, i) => {
      at += GAP[kind(k)] + (i ? typing(order[i - 1]) : 0);
      return setTimeout(() => setN(i + 1), at);
    });
    if (auto) timers.push(setTimeout(() => setTi((i) => (i + 1) % TASKS.length), at + typing(order.at(-1)) + HOLD));
    return () => timers.forEach(clearTimeout);
  }, [order, ti, run, visible, still, auto]);

  const pick = (i) => {
    setAuto(false);
    setNote(null);
    if (i === ti) setRun((r) => r + 1);
    else setTi(i);
  };

  // A note opens under its link, inside the figure, and stops the tasks cycling so it stays put.
  const toggleNote = (id, el) => {
    setAuto(false);
    if (note?.id === id) {
      setNote(null);
      return;
    }
    const fr = ref.current.getBoundingClientRect();
    const lr = el.getBoundingClientRect();
    const width = Math.min(NOTES[id].width || 540, fr.width - 16);
    const left = Math.max(8, Math.min(lr.left - fr.left - 16, fr.width - width - 8));
    setNote({ id, from: el, top: lr.bottom - fr.top + 8, left, width });
  };
  const closeNote = () => {
    note?.from.focus({ preventScroll: true });
    setNote(null);
  };

  useEffect(() => {
    if (!note) return undefined;
    noteRef.current?.focus({ preventScroll: true });
    const away = (e) => {
      if (!noteRef.current?.contains(e.target) && !note.from.contains(e.target)) setNote(null);
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        note.from.focus({ preventScroll: true });
        setNote(null);
      }
    };
    const resize = () => setNote(null);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    window.addEventListener('resize', resize);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
      window.removeEventListener('resize', resize);
    };
  }, [note]);

  const shown = new Set(order.slice(0, n));
  const now = still ? null : order[n - 1];
  const none = new Set();

  return (
    <NoteCtx.Provider value={{ openId: note?.id, toggle: toggleNote }}>
      <figure className="pt" ref={ref} aria-label="Four proxy tasks for evaluating a temporal user model">
        <div className="pt-tabs" role="group" aria-label="Task">
          {TASKS.map((t, i) => (
            <button key={t.id} type="button" aria-pressed={i === ti} onClick={() => pick(i)}>
              {t.tab}
            </button>
          ))}
        </div>
        <div className="pt-stage" ref={stage} style={height ? { height } : undefined}>
          {TASKS.map((t, i) => (
            <Panel key={t.id} task={t} ti={i} active={i === ti}
              shown={i === ti ? shown : none} now={i === ti ? now : null} />
          ))}
        </div>
        {note && (
          <div
            className="pt-note"
            ref={noteRef}
            id={`pt-note-${note.id}`}
            role="dialog"
            aria-label={NOTES[note.id].label}
            tabIndex={-1}
            style={{ top: note.top, left: note.left, width: note.width }}
          >
            <button type="button" className="pt-note-close" aria-label="Close" onClick={closeNote}>
              ×
            </button>
            <div className="pt-note-body">{NOTES[note.id].body}</div>
          </div>
        )}
      </figure>
    </NoteCtx.Provider>
  );
}
