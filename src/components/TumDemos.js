import { useState } from 'react';
import { prefersReducedMotion } from './conversationPlayer';
import ChangeOverTime from './ChangeOverTime';
import FutureDemo from './FutureDemo';
import SlideDeck from './SlideDeck';
import TextYourselfDemo from './TextYourselfDemo';
import pastSelves from '../data/tum-past-selves.json';
import moreSelves from '../data/tum-past-selves-astra.json';
import selfReflection from '../data/tum-self-reflection.json';
import change from '../data/tum-change.json';
import future from '../data/tum-future.json';

// What you can do with temporal user models, one demo a slide, each in Homecoming's own UI.

const FACES = `${process.env.PUBLIC_URL}/images/tum/faces`;

function SelfReflection() {
  return <TextYourselfDemo data={selfReflection} photos={FACES} />;
}

function Change() {
  return <ChangeOverTime data={change} photos={FACES} />;
}

function Future() {
  return <FutureDemo data={future} photos={FACES} />;
}

// Now → 2019 first (gpt-6.3-astra on both sides; the most accessible, and the demo opens on the first chat), then the first
// chat from the app, then any other Astra chats in the file. Each is replied to by a different you, so that you's face
// on the slider switches to it (TextYourselfDemo).
const LEAD = 'now-to-2019';
const PAST_SELVES = {
  chats: [
    ...moreSelves.chats.filter((c) => c.id === LEAD),
    {
      id: 'self-2019-now',
      short: '2019 → 2026',
      text: 'You from 2019 asks you in 2026 what it should be worried about',
      textingAs: pastSelves.textingAs,
      replying: pastSelves.replying,
      topic: pastSelves.topic,
      day: pastSelves.day,
      turns: pastSelves.turns,
    },
    ...moreSelves.chats.filter((c) => c.id !== LEAD),
  ],
};

function PastSelves() {
  return <TextYourselfDemo data={PAST_SELVES} photos={FACES} />;
}

// The segmented control's icons: 16px line glyphs in the system's style.
const icon = (...paths) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {paths.map((d) => (d.startsWith('circle') ? <circle key={d} cx="12" cy="12" r="10" /> : <path key={d} d={d} />))}
  </svg>
);

const SLIDES = [
  {
    title: 'Have your past selves talk to each other',
    short: 'Past selves',
    icon: icon('M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z', 'M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1'),
    Body: PastSelves,
    caption: '',
  },
  {
    title: 'See how your answers change over the years',
    short: 'Reflection',
    icon: icon('circle', 'M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3', 'M12 17h.01'),
    Body: SelfReflection,
    caption: '',
  },
  {
    title: 'Quantify how much you’ve changed',
    short: 'Change',
    icon: icon('M3 3v18h18', 'm19 9-5 5-4-4-3 3'),
    Body: Change,
    caption: '',
  },
  {
    title: 'Make predictions about the future',
    short: 'Future',
    icon: icon('M5 22h14', 'M5 2h14', 'M17 22v-4.2a2 2 0 0 0-.6-1.4L12 12l-4.4 4.4a2 2 0 0 0-.6 1.4V22', 'M7 2v4.2a2 2 0 0 0 .6 1.4L12 12l4.4-4.4a2 2 0 0 0 .6-1.4V2'),
    Body: Future,
    caption: '',
  },
];


function TumDemos() {
  const [index, setIndex] = useState(0);

  // Arrow keys only once the reader is interacting with the deck, so the page's own keyboard scrolling is left alone.
  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') setIndex((v) => Math.min(v + 1, SLIDES.length - 1));
    else if (e.key === 'ArrowLeft') setIndex((v) => Math.max(v - 1, 0));
  };

  return (
    <div
      className={`pw-deck tum-deck${prefersReducedMotion() ? ' pw-static' : ''}`}
      role="region"
      aria-roledescription="carousel"
      aria-label="What you can do with temporal user models"
      onKeyDown={onKeyDown}
    >
      <SlideDeck slides={SLIDES} index={index} onIndexChange={setIndex} kicker="Demos" nav="segmented" />
    </div>
  );
}

export default TumDemos;
