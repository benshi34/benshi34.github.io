import { Link } from 'react-router-dom';
import TumArchitecture from '../components/TumArchitecture';
import TumBaselines from '../components/TumBaselines';
import TumDemos from '../components/TumDemos';
import TumDecisionTypes from '../components/TumDecisionTypes';
import TumDecentralized from '../components/TumDecentralized';
import { ProxyTasks } from '../components/TumEvaluation';
import TumPipeline from '../components/TumPipeline';
import TumHillClimb from '../components/TumHillClimb';
import TumMiniSamples from '../components/TumMiniSamples';
import Video from '../components/Video';
import hillClimb from '../data/tum-hill-climb.json';
import miniSamples from '../data/tum-mini-samples.json';
import formulas from '../data/tum-math.json';

export const meta = {
  slug: 'temporal-user-models',
  title: 'Temporal User Models',
  author: 'Quan Shi and Diyi Yang',
  affiliation: 'Stanford University',
  date: 'December 2026',
  description:
    'Temporal user models are models of a person frozen at a point in time, so you can talk to your past selves and revisit the decisions you made.',
};

const REFS = {
  exaSnapshot: 'https://exa.ai/blog/exa-snapshot',
  timePortal: 'https://epochal.com/blog/introducing-time-portal',
  talkie: 'https://talkie-lm.com/',
  homecoming: 'https://github.com/benshi34/homecoming',
  homecomingInstall: 'https://github.com/benshi34/homecoming#install',
  fedEvalGoogle: 'https://arxiv.org/abs/1910.10252',
  fedEvalApple: 'https://arxiv.org/abs/2102.08503',
  impersona: 'https://arxiv.org/abs/2504.04332',
  gum: 'https://arxiv.org/abs/2505.10831',
  longnap: 'https://arxiv.org/abs/2603.05923',
};

function Ref({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

// Computer Modern outlines keep the same spacing offline. Keep the underlying
// MathML available for assistive technology and copying.
function Formula({ name, label, children }) {
  const { width, path } = formulas[name];
  return (
    <span className="tum-math">
      <span className="visually-hidden">
        <math aria-label={label}>{children}</math>
      </span>
      <svg
        aria-hidden="true"
        width={`${width / 100}em`}
        height="1.1em"
        viewBox={`0 -80 ${width} 110`}
        fill="currentColor"
      >
        <path d={path} />
      </svg>
    </span>
  );
}

function LabelVariable({ symbol }) {
  return (
    <Formula name={`(${symbol})`}>
      <mo>(</mo><mi>{symbol}</mi><mo>)</mo>
    </Formula>
  );
}

function HistoryBeforeTime() {
  return (
    <msub>
      <mi>H</mi>
      <mrow>
        <mo lspace="0em" rspace="0em">&lt;</mo>
        <mi>t</mi>
      </mrow>
    </msub>
  );
}

export default function TemporalUserModels() {
  return (
    <>
      <div className="post-tldr">
        <p className="post-tldr-body">
          <span className="post-tldr-label">TLDR:</span> We introduce{' '}
          <strong>temporal user models (TUMs)</strong>: models of a person
          frozen at a point in time, which you can run on your Mac. They let you chat with your
          past selves, revisit consequential past decisions, and run simulations
          where different versions of yourself talk to each other. Because each
          model only knows what you knew up to a given date, they also give you
          a natural testbed for individualized event forecasting. Overall, TUMs
          open up a new way of interacting with yourself.
        </p>
      </div>

      <p>
        This past year I’ve been fascinated with work on building interactive
        models of the world at some timestamp in the past. A time-bounded view
        of the world is a clean testbed for forecasting, a lens on how ideas and
        culture shift, and simply a strange and fun thing to talk to. Some super
        cool ones include: (1){' '}
        <Ref href={REFS.exaSnapshot}>Exa&apos;s Snapshot</Ref> and{' '}
        <Ref href={REFS.timePortal}>Epochal&apos;s Time Portal</Ref> let agents
        search and browse the web pinned to a cutoff date, (2){' '}
        <Ref href={REFS.talkie}>Talkie</Ref> goes further and trains a 13B
        &quot;vintage&quot; language model only on text published before 1931.
      </p>

      <p>
        An interesting thought is that a substantial amount of longitudinal data
        exists about me too. In the fall I released a desktop app,{' '}
        <Link to="/blog/homecoming">Homecoming</Link>, that gathers local and cloud
        data exports throughout a lifetime of digital footprint, and assembles them
        into a single hub that humans and agents alike can search, query and build
        on. It surprised me how much context about me existed already. Google,
        whether I like it or not, has kept all searches and YouTube watches
        I&apos;ve made since I was 11, and Google Maps had been logging my location
        every hour since 2015. There were also all my text messages since middle
        school, emails, Drive files, geotagged photos, Spotify listening history,
        Uber rides, Amazon purchases… Taken together, these sources paint a
        detailed picture of who I am at every step in my growth as a human,{' '}
        <em>over time</em>. Can we
        build interactive models of that growth, ones that let us revisit our past
        in new ways and learn new things about ourselves?
      </p>

      <p>
        In line with this, this project, <strong>Temporal User Models</strong>,
        trains timestamped user models on behavior up to a specific point in an
        individual’s life. Here are some cool things you can do with Temporal User
        Models:
      </p>

      <TumDemos />

      <p>
        There are probably lots of use cases I haven’t thought about. Excited
        to see where people take this! You can try out TUMs through the{' '}
        <Ref href={REFS.homecomingInstall}>Homecoming Mac app</Ref> or
        through <Ref href={REFS.homecoming}>the codebase</Ref>. If you are
        working on similar things or want help setting it up for
        yourself, I am more than happy to hop on a call; pls reach out to me
        at <a href="mailto:benshi@stanford.edu">benshi@stanford.edu</a> :)
      </p>

      <p>
        Below we dive into some of the technical challenges in building user
        models that can accurately represent an individual’s decision-making
        over time.
      </p>

      <h2 id="architecture">Architecture of a Temporal User Model</h2>

      <div className="tum-formulation">
        <p>
          <em>
            The goal of our system is to answer the following question as
            precisely as possible: Given a particular situation, how would an
            individual at a particular point in their life respond?
          </em>{' '}
          We can decompose this modeling problem into three components:
        </p>

        <p>
          <strong>1. Historical context <LabelVariable symbol="H" /></strong>:{' '}
          A longitudinal record of an individual&apos;s life, consisting of
          timestamped observations such as emails, messages, activity logs,
          documents, and other digital interactions. This information is
          available to the system a priori.
        </p>

        <p><strong>2. Inference-time inputs</strong></p>
        <ul>
          <li>
            <strong>Time <LabelVariable symbol="t" /></strong> — The point in the
            individual&apos;s life we wish to model. This determines which
            historical information is available to the model, denoted by{' '}
            <Formula name="history" label="History before time t">
              <HistoryBeforeTime />
            </Formula>.
          </li>
          <li>
            <strong>Situational context <LabelVariable symbol="c" /></strong> — The
            immediate circumstances presented to the individual, such as an
            ongoing conversation, an information query, or a decision they
            must make.
          </li>
        </ul>

        <p>
          <strong>3. Output <LabelVariable symbol="a" /></strong>:{' '}
          A prediction of the action the individual would take given these
          circumstances.
        </p>

        <p>
          Formally, we wish to model the distribution:{' '}
          <Formula
            name="distribution"
            label="Probability of action a given history before time t, situational context c, and time t"
          >
            <mi>P</mi><mo>(</mo><mi>a</mi><mo>∣</mo>
            <HistoryBeforeTime />
            <mo>,</mo><mi>c</mi><mo>,</mo><mi>t</mi><mo>)</mo>
          </Formula>, where an action could be a text message, a decision, or
          some other observable behavior.
        </p>
      </div>

      <h3 id="search-harness">How do we incorporate a user’s history?</h3>

      <p>
        The core problem here is how we choose to ingest this long history{' '}
        <Formula name="history" label="History before time t">
          <HistoryBeforeTime />
        </Formula>. I would broadly classify solutions into two categories:
      </p>

      <ul>
        <li>
          <strong>Encode the history in the model’s weights.</strong> In our
          previous work on <Ref href={REFS.impersona}>IMPersona</Ref>, for
          example, we used supervised fine-tuning (SFT) on each person’s
          message history, pairing the conversation so far with the reply
          they actually sent.
        </li>
        <li>
          <strong>Provide the history as external context.</strong> At
          inference time, we can pass the entire history to a long-context
          model if it fits, or give the model a search harness to look up
          whatever’s relevant to the situation at hand (e.g.,{' '}
          <Ref href={REFS.longnap}>LongNAP</Ref>, <Ref href={REFS.gum}>GUM</Ref>).
        </li>
      </ul>

      <p>
        Especially given my goal of producing user models that can run on a
        Mac and the sheer volume of data we have to ingest (a lifetime’s
        worth of emails, messages, documents, activity logs, etc.), it seems
        quite hopeless in today’s open-source landscape to get an accurate
        user model by training all of this information into its weights.
        I don’t anticipate this will always be the case, but in this work we
        explore the second architectural option, where user context is
        provided as nonparametric information. In this regime, We train
        time-specific LoRAs using examples from before each cutoff to
        effectively utilize a <strong>search harness</strong> that lets it
        query your Homecoming library, read the results, and decide what to
        look up next. Essentially, the goal of training is to teach the model:
      </p>

      <ol>
        <li>
          Given the current context, how to get really good at{' '}
          <strong>searching over your personal history</strong> to uncover
          relevant information and memories.
        </li>
        <li>
          Given retrieved memories, understand how you as an individual would{' '}
          <strong>process this information</strong> to formulate a decision
          or action in the current situation.
        </li>
      </ol>

      <TumArchitecture />

      <p>
        The above image illustrates our harness setup. Homecoming stores
        your information locally as a sql database — the search harness then
        just becomes sql queries over that database. A consideration for
        this design here is that by only allowing sql queries, you lose the
        expressivity of a more universal interface (ie a terminal) that
        naturally permits more complex behavior such as maintaining some
        sort of memory file — however, it was necessary to ensure
        sufficiently fast lookups. In addition to this, we find that this simpler
        harness leads to much better performance in smaller models, which is
        important given one of our goals is to enable temporal user models
        to run locally on device.
      </p>

      <h3 id="training-and-evaluation">Training and Evaluating a Temporal User Model</h3>

      <p>
        In an age where models can optimize almost anything you can score
        (autoresearch loops are getting much better at iterating on training
        runs, and prompts are just English, so they&apos;re relatively simple
        to search over), the importance of defining an automatable proxy
        objective when the real objective is hard to measure cannot be
        overstated. Much of the iteration in this project came down to one
        question: what automated metrics can I derive from my own data that
        (1) predict how a model will actually perform on the downstream
        distribution I care about, and (2) carry over to other people and
        their data, not just mine?
      </p>

      <p>
        We create 4 proxy tasks from our data that allow us to evaluate,
        as well as train, temporal user models.
      </p>

      <ProxyTasks />

      <p>
        An interesting baseline is how well models do on these tasks out of
        the box: results shown below. I&apos;m actually quite surprised at how
        well they predict my next action, espeically given I&apos;d put the
        realistic ceiling at around 63%, a bootstrapped estimate with human
        labels. The core reason for this is that the task generation pipeline
        is imperfect: it&apos;s built to cheaply produce good enough tasks that
        work across many people, rather than running many rounds of LLM-judge
        review to make every task clean.
      </p>

      <TumBaselines />

      <p>
        One interpretation is that giving the model information in context is
        already a strong baseline for a user model. Most decisions have only a
        few dominant principal components, and those usually show up in just a
        couple of records: whether I’ll help a friend move a couch after a
        potluck mostly comes down to whether I’m free and how close we are,
        both right there in our recent texts. The gap is in the long tail. Some
        decisions have no dominant principal component, like whether I’d get
        dinner with a friend I used to be close with when they’re passing
        through town: the model has to analyze the relationship over a super
        long horizon, across years of messages. Recreating the reasons behind those
        means processing far more context, which is much harder.
      </p>

      <TumDecisionTypes />

      <p>
        A weird scenario is that that type B datapoints ends up being quite the
        minority: I don&apos;t actually make decisions that draw on very deep
        history that commonly, which makes training for this behavior
        incredibly difficult. I&apos;m guessing this is the case for most
        people as well -- I might be a bit overgeneralizing here though. Prompt
        optimization can take us some of the way!
      </p>

      <p>
        As for training: it’s unfortunate that we can’t train the frontier
        models as much of the capability aren&apos;t super domain specific
        (better search capabilities generically lead to better performance on
        our evals). I believe a smaller model can eventually outperform the
        frontier ones, but it will take more tinkering.
      </p>

      <p>
        The more tractable deliverable is figuring out whether small scale
        training can bridge enough of the gap to give us a{' '}
        <em>relatively</em> capable local model. We train Inkling 2 Mini, a
        great model that runs locally on MacBooks with over 32 GB of RAM. Using
        these task primitives, we built a basic training pipeline: a mix of
        tasks for a warm start (SFT distillation from a teacher), and a
        separate slice of them for RL:
      </p>

      <TumPipeline />

      <TumHillClimb data={hillClimb} />

      <p>
        With this recipe, Inkling 2 Mini became fairly capable: on held-out
        decisions and voice, it beats an untrained Inkling 2 Small, a model
        more than 20x its size (594B vs 26B parameters). And it runs on your
        laptop. We show some samples of its outputs below:
      </p>

      <TumMiniSamples data={miniSamples} />

      <p>
        The key thing that needed many rounds of iteration was the data
        mixture. Single-turn decision making is useful, but it can bias the
        model toward behaviors that aren’t right for how it will be deployed.
        In my texts, most decisions don’t actually require external context
        (about two-thirds of the warm-start set need nothing outside the
        chat): a reasonable call can be made just by reading the current
        conversation properly. But people will eventually use this to
        self-reflect and pull together lots of different facts, so these
        decisions don’t always represent what the model needs to be good at.
      </p>

      <h3 id="other-people">Will it work for other people?</h3>

      <p>
        One more thing: a lot of the methodology here was based off of
        my own data: including the regex filtering, the LLM curator,
        the judge rubrics, and the task mix we train on. To
        scientifically evaluate whether these design decisions will
        transfer to unseen populations, we need to design ways to
        evaluate designs that protect the data privacy of the
        participants. This is especially challenging given that we are
        working with data that has a lot of hard to anticipate edge
        cases: texts that only start a few years ago, lives that
        happen mostly in group chats, random data gaps, multilingual
        data... And when you can&apos;t look at someone&apos;s data,
        it&apos;s hard to root cause any performance deformities.
      </p>

      <p>
        Homecoming is great because enables decentralized evaluation research
        at its core: every participant&apos;s library is built on
        their own Mac, in the same format, and nothing in it is uploaded. The
        next step is letting an experiment travel to the data instead of the
        other way around: it ships as code, builds its tasks from each
        participant&apos;s own library, runs the model and the judge on their
        Mac, and sends back only the numbers, which the participant reads
        before anything leaves. It&apos;s the same idea as federated
        evaluation, which <Ref href={REFS.fedEvalGoogle}>Google</Ref> and{' '}
        <Ref href={REFS.fedEvalApple}>Apple</Ref> use to measure on-device
        personalization.
      </p>

      <TumDecentralized />

      <h2 id="conclusions">Remembering who we were</h2>

      <Video
        src={`${process.env.PUBLIC_URL}/videos/tum-homecoming.mp4`}
        poster={`${process.env.PUBLIC_URL}/videos/tum-homecoming-poster.jpg`}
        caption="Query a Past You in Homecoming."
        autoPlay
        loop
      />

      <p>
        Overall I’m really excited about temporal user models as a new way for
        people to interact with their past. Life gets mundane sometimes. Work
        gets demanding, the days start to blur together, and whole months go
        by on autopilot. I sometimes feel like I myself am suffering the
        context rot that we often make fun of our coding agents for having.
        Sometimes we forget the experiences that makes us deeply human, the
        thoughts, dreams, ambitions that we once had, the friends we used to
        text every day, the songs we used to write, the things we were once
        sure we’d do. Watching my temporal user models converse, as well as
        using the features of homecoming as a whole has helped me rediscover
        relationships, aspects of myself that I sometimes feel I have lost.
      </p>

      <p>
        In the quest to democratize access to superintelligence, I’m excited
        about applications that are tangential to automating tasks: ones that
        don’t do things for us, but help us remember who we are and what we
        wanted. In a world where anything can be possible, maintaining the
        agency and desire to <strong>want things</strong> will be more
        important than ever. I’m excited for ways to not only help humans reach their ambitions
        potential faster, but also formulate those ambitions in the first
        place, so we don’t lose our basic human agency to superintelligent
        systems that seem like they can do anything.
      </p>

      <p>
        Please try out temporal user models if this sounds interesting to
        you! Once again, you can do so by{' '}
        <Ref href={REFS.homecomingInstall}>installing the homecoming app</Ref>,
        or you can mod the codebase directly at{' '}
        <Ref href={REFS.homecoming}>this link</Ref>.
      </p>
    </>
  );
}
