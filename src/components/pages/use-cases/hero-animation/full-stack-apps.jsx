'use client';

import { cubicBezier, motion, useMotionValueEvent, useTransform } from 'framer-motion';
import PropTypes from 'prop-types';
import { createContext, useContext, useLayoutEffect, useMemo, useRef } from 'react';

// When everything happens and with which curve. A clip has a start and a duration in ms and a cubic
// bezier. The scene is a function of the time and this file.
import TIMELINE from './full-stack-apps-timeline.json';
import { Canvas, Label, Stripes } from './shared';
import { clamp, FADE, mix } from './timeline';
import { LoopGroup, Timeline, useTime } from './timeline-context';

const PROMPT = 'Build a realtime chat app with sign-in, files, and AI';
const SERVICES = ['Postgres', 'Auth', 'Object Storage', 'Functions', 'AI Gateway', 'Realtime'];

const FADE_MS = FADE * 1000;
// The dots of the one who is writing give way to the message.
const WRITING_FADE_MS = 80;

const SceneContext = createContext(null);

const createClip = ({ start, duration, ease }) => {
  const curve = cubicBezier(...ease);
  const getLinear = (time) => clamp((time - start) / duration);

  return {
    start,
    end: start + duration,
    curve,
    // From 0 to 1 at a steady pace, and the same after the curve of the clip
    getLinear,
    getProgress: (time) => {
      const progress = getLinear(time);
      return progress === 0 || progress === 1 ? progress : curve(progress);
    },
  };
};

const useScene = () => useContext(SceneContext);

/** A motion value derived from the time in ms. */
const useTimed = (getValue) => useTransform(useScene().time, getValue);

/** Fades in with one clip and, optionally, out with another one. */
const Fade = ({ show, hide, children }) => {
  const { clips } = useScene();
  const opacity = useTimed(
    (time) =>
      (show ? clips[show].getProgress(time) : 1) * (hide ? 1 - clips[hide].getProgress(time) : 1)
  );

  return <motion.g style={{ opacity }}>{children}</motion.g>;
};

Fade.propTypes = {
  show: PropTypes.string,
  hide: PropTypes.string,
  children: PropTypes.node.isRequired,
};

/** Runs `draw` with the time whenever it changes, and after every change of the timeline. */
const useDraw = (draw) => {
  const { time } = useScene();
  useMotionValueEvent(time, 'change', draw);
  useLayoutEffect(() => draw(time.get()));
};

/** How much of a text is typed. The first letter is there as soon as the clip starts. */
const getTyped = (time, text, clip, kept = 0) => {
  if (time < clip.start) return '';
  // The small number is for the rounding: 0.1 * 3 is a little more than 0.3
  const typed = Math.floor(clip.getProgress(time) * (text.length - kept) + 1e-6) + 1;
  return text.slice(0, clamp(kept + typed, 0, text.length));
};

const BLACK = '#000';
const WHITE = '#fff';
const GREEN = '#39a57d';
const MINT = '#34d59a';
const LIGHT_MINT = '#e4f1eb';
const ORANGE = '#f99d51';
const GRAY_98 = '#fafafa';
const GRAY_60 = '#94979e';
const GRAY_50 = '#797d86';
const GRAY_40 = '#61646b';
const GRAY_30 = '#494b50';
const GRAY_20 = '#303236';
const GRAY_15 = '#242628';
const GRAY_10 = '#18191b';

const SEND_ARROW = (
  <path
    d="M560 174.559v-12.278M555.906 165.968l4.093-4.093 4.093 4.093"
    strokeWidth={1.2}
    strokeLinecap="square"
  />
);

/** 0 at rest, 1 when pressed, then a soft bounce back through a small negative value. */
const getPress = (time, clip) => {
  if (time < clip.end) return clip.getProgress(time);

  const released = (time - clip.end) / 1000;
  return Math.exp(-9 * released) * Math.cos(14 * released);
};

const TEXT_X = 80;

const Input = () => {
  const { clips, settings } = useScene();
  const { typing, press } = clips;
  const textRef = useRef(null);
  const caretRef = useRef(null);
  const sendScale = useTimed((time) => 1 - 0.2 * getPress(time, press));
  // It blinks while nothing is typed and stays on during the typing.
  const caretOpacity = useTimed((time) => {
    if (time >= typing.start && time < typing.end) return 1;

    const idle = time < typing.start ? time : time - typing.end;
    return Math.floor(idle / settings.caretBlink) % 2 ? 0 : 1;
  });

  useDraw((time) => {
    const typed = getTyped(time, PROMPT, typing);
    if (typed === textRef.current.textContent) return;

    textRef.current.textContent = typed;
    const width = typed ? textRef.current.getComputedTextLength() + 3 : 0;
    caretRef.current.setAttribute('x', TEXT_X + width);
  });

  return (
    <Fade hide="input-out">
      <rect x={64} y={105} width={528} height={95} fill={WHITE} fillOpacity={0.07} />
      <rect x={64.5} y={105.5} width={527} height={94} stroke={WHITE} strokeOpacity={0.4} />
      <Label ref={textRef} xmlSpace="preserve" x={TEXT_X} y={138} size={18} fill={GRAY_98} />
      <motion.g style={{ opacity: caretOpacity }}>
        <rect x={TEXT_X} y={122} width={2} height={20} fill={MINT} ref={caretRef} />
      </motion.g>
      <motion.g style={{ scale: sendScale }}>
        <g stroke={GRAY_50}>
          <rect x={544} y={152} width={32} height={32} fill={GRAY_15} stroke="none" />
          {SEND_ARROW}
        </g>
        <Fade show="send-ready">
          <g stroke={BLACK}>
            <rect x={544} y={152} width={32} height={32} fill={LIGHT_MINT} stroke="none" />
            {SEND_ARROW}
          </g>
        </Fade>
      </motion.g>
    </Fade>
  );
};

const UserIcon = () => (
  <>
    <ellipse cx={575.998} cy={138.662} rx={9.6} ry={5.3335} fill={GRAY_60} />
    <circle cx={576.071} cy={124.461} r={5.4535} fill={GRAY_60} />
    <circle cx={576} cy={128} r={15} stroke={BLACK} strokeWidth={2} />
    <circle cx={576} cy={128} r={15.5} stroke={GRAY_60} />
  </>
);

const AgentIcon = () => (
  <g transform="translate(64 160)">
    <path
      d="M9.25 23v-4.75A5.25 5.25 0 0 1 14.5 13h3a5.25 5.25 0 0 1 5.25 5.25V23H9.25Z"
      fill={GRAY_60}
    />
    <path d="M16 13V9.5" stroke={GRAY_60} strokeWidth={1.5} />
    <circle cx={16} cy={8.25} r={1.5} fill={GRAY_60} />
    <circle cx={13.2031} cy={18.3516} r={1.5} fill={BLACK} />
    <circle cx={18.7969} cy={18.3516} r={1.5} fill={BLACK} />
    <circle cx={16} cy={16} r={15.5} stroke={GRAY_60} />
  </g>
);

// Brightness of one of three dots: a soft wave runs from the first dot to the last one.
const getDotOpacity = (time, index, cycle) => {
  if (time < 0) return 0;

  const phase = time / cycle - index * 0.2;
  return mix(0.2, 1, (0.5 + 0.5 * Math.cos(phase * 2 * Math.PI)) ** 1.5);
};

// The agent's line, step by step. `kept` is the number of characters that stay from the step before.
const STATUSES = [
  { clip: 'status-project', text: 'Creating a Neon project', kept: 0 },
  ...SERVICES.map((name, index) => ({
    clip: `status-${index + 1}`,
    text: `Adding ${name}`,
    kept: index ? 'Adding '.length : 0,
  })),
  { clip: 'status-live', text: 'Your app is live', kept: 0, isFinal: true },
];

const getStatus = (time, clips) =>
  STATUSES.filter(({ clip }) => time >= clips[clip].start).reduce(
    (latest, status) =>
      latest && clips[latest.clip].start > clips[status.clip].start ? latest : status,
    null
  );

const StatusDot = ({ index }) => {
  const { clips, settings } = useScene();
  const fillOpacity = useTimed((time) => {
    const status = getStatus(time, clips);
    if (!status || status.isFinal || time < clips[status.clip].end) return 0;
    return getDotOpacity(time - clips[status.clip].end, index, settings.dotsCycle);
  });

  return <motion.tspan style={{ fillOpacity }}>.</motion.tspan>;
};

StatusDot.propTypes = {
  index: PropTypes.number.isRequired,
};

// One text for all the steps: the word that stays is never redrawn, so it does not blink.
const Status = () => {
  const { clips } = useScene();
  const textRef = useRef(null);
  const dotsRef = useRef(null);
  const position = { x: 108, y: 183, size: 18, fill: MINT };

  useDraw((time) => {
    const status = getStatus(time, clips);
    const typed = status ? getTyped(time, status.text, clips[status.clip], status.kept) : '';
    if (typed === textRef.current.textContent) return;

    textRef.current.textContent = typed;
    dotsRef.current.setAttribute('x', position.x + textRef.current.getComputedTextLength() + 1);
  });

  return (
    <>
      <Label ref={textRef} xmlSpace="preserve" {...position} />
      <Label ref={dotsRef} {...position}>
        {[0, 1, 2].map((index) => (
          <StatusDot index={index} key={index} />
        ))}
      </Label>
    </>
  );
};

const Chat = () => (
  <Fade show="message">
    <Label x={143} y={135} size={18} fill={GRAY_98}>
      {PROMPT}
    </Label>
    <UserIcon />
    <Fade show="reply">
      <AgentIcon />
    </Fade>
    <Status />
  </Fade>
);

const TAG_RIGHT = 608;
const TAG_HEIGHT = 24;
// Geist Mono at 13px: every character has the same width.
const TAG_CHARACTER_WIDTH = 7.8;

const TagBox = ({ label, color, children }) => {
  const width = Math.ceil(label.length * TAG_CHARACTER_WIDTH + 28);
  const x = TAG_RIGHT - width;

  return (
    <g transform={`translate(${x} 48)`}>
      {children(width)}
      <Label x={20} y={16.5} size={13} fill={color} mono>
        {label}
      </Label>
    </g>
  );
};

TagBox.propTypes = {
  label: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  children: PropTypes.func.isRequired,
};

// The status of the app. "building" turns into "live" in one step, and "live" flashes before it
// settles.
const StatusTag = () => {
  const { clips, settings } = useScene();
  const { start: buildingStart } = clips.building;
  const { start: liveStart, end: liveEnd, curve } = clips.live;
  const building = useTimed((time) => (time < liveStart ? clips.building.getProgress(time) : 0));
  const live = useTimed((time) => (time >= liveStart ? 1 : 0));
  const blink = useTimed((time) =>
    Math.floor((time - buildingStart) / settings.tagBlink) % 2 ? 0.25 : 1
  );
  const flash = useTimed((time) => {
    const settleStart = liveStart + settings.liveHold;
    return 1 - curve(clamp((time - settleStart) / Math.max(liveEnd - settleStart, 1)));
  });

  return (
    <>
      <motion.g style={{ opacity: building }}>
        <TagBox label="building" color={ORANGE}>
          {(width) => (
            <>
              <rect width={width} height={TAG_HEIGHT} fill={ORANGE} fillOpacity={0.18} />
              <motion.rect
                x={8}
                y={9}
                width={6}
                height={6}
                fill={ORANGE}
                style={{ opacity: blink }}
              />
            </>
          )}
        </TagBox>
      </motion.g>
      <motion.g style={{ opacity: live }}>
        <TagBox label="live" color={BLACK}>
          {(width) => (
            <>
              <rect width={width} height={TAG_HEIGHT} fill={MINT} />
              <motion.rect
                width={width}
                height={TAG_HEIGHT}
                fill={WHITE}
                style={{ opacity: flash }}
              />
              <rect x={8} y={9} width={6} height={6} fill={BLACK} />
            </>
          )}
        </TagBox>
      </motion.g>
    </>
  );
};

const Bar = ({ x, y, width, fill }) => <rect x={x} y={y} width={width} height={8} fill={fill} />;

Bar.propTypes = {
  x: PropTypes.number.isRequired,
  y: PropTypes.number.isRequired,
  width: PropTypes.number.isRequired,
  fill: PropTypes.string.isRequired,
};

// Messages stand at the bottom of the chat and make room for the next one.
const MESSAGE_ROW = 48;

const Message = ({ show, children }) => {
  const clip = useScene().clips[show];
  const opacity = useTimed(clip.getLinear);
  const y = useTimed((time) => mix(8, 0, clip.getProgress(time)));

  return <motion.g style={{ opacity, y }}>{children}</motion.g>;
};

Message.propTypes = {
  show: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

const WritingDot = ({ index }) => {
  const { clips, settings } = useScene();
  const opacity = useTimed((time) =>
    getDotOpacity(time - clips.app.start, index, settings.dotsCycle)
  );

  return (
    <motion.rect
      x={253 + index * 12}
      y={125}
      width={6}
      height={6}
      fill={GRAY_60}
      style={{ opacity }}
    />
  );
};

WritingDot.propTypes = {
  index: PropTypes.number.isRequired,
};

const Conversation = () => {
  const { clips } = useScene();
  const y = useTimed((time) => mix(MESSAGE_ROW, 0, clips['make-room'].getProgress(time)));
  const writing = useTimed((time) => 1 - clamp((time - clips.incoming.start) / WRITING_FADE_MS));

  return (
    <>
      <motion.g style={{ y }}>
        <rect x={209} y={112} width={32} height={32} fill={GRAY_15} />
        <motion.g style={{ opacity: writing }}>
          {[0, 1, 2].map((index) => (
            <WritingDot index={index} key={index} />
          ))}
        </motion.g>
        <Message show="incoming">
          <Bar x={253} y={117} width={144} fill={GRAY_20} />
          <Bar x={253} y={131} width={236} fill={GRAY_10} />
        </Message>
      </motion.g>
      <Message show="answer">
        <Bar x={436} y={165} width={112} fill={GREEN} />
        <Bar x={368} y={179} width={180} fill={GRAY_30} />
        <rect x={560} y={160} width={32} height={32} fill={LIGHT_MINT} />
      </Message>
    </>
  );
};

// The finished app fades in as one screen.
const App = () => (
  <Fade show="app">
    <Label x={273} y={66} fill={GRAY_98}>
      https://my-app
    </Label>
    <rect x={184} y={81} width={1} height={142} fill={GRAY_20} />
    <Label x={64} y={115} size={14} fill={GRAY_98}>
      Chats
    </Label>
    <Bar x={64} y={135} width={8} fill={GREEN} />
    <Bar x={80} y={135} width={56} fill={GRAY_30} />
    <Bar x={64} y={155} width={8} fill={GRAY_15} />
    <Bar x={80} y={155} width={80} fill={GRAY_15} />
    <g opacity={0.6}>
      <Bar x={64} y={175} width={8} fill={GRAY_15} />
      <Bar x={80} y={175} width={48} fill={GRAY_15} />
    </g>
    <Conversation />
  </Fade>
);

const Window = () => {
  const { window: rise } = useScene().clips;
  const y = useTimed((time) => mix(140, 0, rise.getProgress(time)));

  return (
    <motion.g style={{ y }}>
      <rect x={40.5} y={40.5} width={575} height={183} fill={BLACK} />
      <rect x={40} y={40} width={576} height={41} fill={GRAY_10} />
      <rect x={40} y={80} width={576} height={1} fill={GRAY_20} />
      <Input />
      <Fade hide="chat-out">
        <Label x={279} y={66} fill={GRAY_98}>
          Coding agent
        </Label>
        <Chat />
      </Fade>
      <App />
      <circle cx={60} cy={60} r={4} fill="#ff5a48" />
      <circle cx={76} cy={60} r={4} fill={GRAY_20} />
      <circle cx={92} cy={60} r={4} fill={GREEN} />
      <StatusTag />
      <rect x={40.5} y={40.5} width={575} height={183} stroke={GRAY_30} />
    </motion.g>
  );
};

const CARD_WIDTH = 170.667;

const Service = ({ name, index }) => {
  const { clips, settings } = useScene();
  const { start, end, curve } = clips[`card-${index + 1}`];
  const x = 64 + (index % 3) * (CARD_WIDTH + 8);
  const y = 340 + Math.floor(index / 3) * 74;
  const box = { x: x + 0.5, y: y + 0.5, width: CARD_WIDTH - 1, height: 65 };
  // The same curve lights the card up and cools it down.
  const getFade = (time) => curve(clamp(time / settings.cardFade));
  const isActive = useTimed((time) => getFade(time - start) * (1 - getFade(time - end)));
  const isDone = useTimed((time) => (time > start + settings.cardFade ? 1 : 0));
  const label = { x: x + CARD_WIDTH / 2, y: y + 39, textAnchor: 'middle' };

  return (
    <>
      <rect stroke={GRAY_20} {...box} />
      <motion.g style={{ opacity: isDone }}>
        <rect fill={BLACK} stroke={GRAY_20} {...box} />
        <Label fill={GRAY_98} {...label}>
          {name}
        </Label>
      </motion.g>
      <motion.g style={{ opacity: isActive }}>
        <rect fill={LIGHT_MINT} stroke={LIGHT_MINT} {...box} />
        <Label fill="#131415" {...label}>
          {name}
        </Label>
      </motion.g>
    </>
  );
};

Service.propTypes = {
  name: PropTypes.string.isRequired,
  index: PropTypes.number.isRequired,
};

const Project = () => (
  <>
    <Fade show="arrow">
      <path d="M328 232v19.5" stroke={GRAY_40} />
      <path d="m328 256 2.887-5h-5.774L328 256Z" fill={GRAY_40} />
    </Fade>
    <Fade show="project">
      <rect x={40} y={264} width={576} height={240} fill={GRAY_15} fillOpacity={0.5} />
      <rect x={40.5} y={264.5} width={575} height={239} stroke={GRAY_40} strokeDasharray="3 3" />
      <path
        d="M87.6074 288.007V312l-9.2117-8.15v7.991H64V288l23.6074.007ZM66.8937 308.948h8.6092v-11.447l9.2117 8.149v-14.751l-17.82-.004-.0009 18.053Z"
        fill={MINT}
      />
      <Label x={100} y={306.5} size={18} fill={GRAY_98}>
        Neon project
      </Label>
      {SERVICES.map((name, index) => (
        <Service name={name} index={index} key={name} />
      ))}
    </Fade>
  </>
);

// The pointer shows up by the corner of the window, to the bottom right of the button.
const Pointer = () => {
  const { pointer } = useScene().clips;
  const x = useTimed((time) => mix(618, 565, pointer.getProgress(time)));
  const y = useTimed((time) => mix(378, 312, pointer.getProgress(time)));
  const opacity = useTimed((time) => clamp((time - pointer.start) / FADE_MS));

  return (
    // It is gone before the window moves away from under it.
    <Fade hide="pointer-out">
      <motion.g style={{ x, y, opacity }}>
        <path
          d="m0 0 23.143 9.257-11.829 2.057-2.057 11.829L0 0Z"
          fill={MINT}
          stroke="#0c0d0d"
          strokeWidth={2}
          paintOrder="stroke"
        />
      </motion.g>
    </Fade>
  );
};

/** The whole scene at one moment. `time` is a motion value in ms from the start of the loop. */
export const FullStackAppsScene = ({ time, timeline }) => {
  const scene = useMemo(() => {
    const clips = Object.entries(timeline.clips).map(([id, clip]) => [id, createClip(clip)]);
    return { time, settings: timeline.settings, clips: Object.fromEntries(clips) };
  }, [time, timeline]);

  return (
    <SceneContext.Provider value={scene}>
      <Project />
      <Window />
      <Pointer />
    </SceneContext.Provider>
  );
};

FullStackAppsScene.propTypes = {
  time: PropTypes.shape({ get: PropTypes.func.isRequired }).isRequired,
  timeline: PropTypes.shape({
    settings: PropTypes.objectOf(PropTypes.number).isRequired,
    clips: PropTypes.objectOf(
      PropTypes.shape({
        start: PropTypes.number.isRequired,
        duration: PropTypes.number.isRequired,
        ease: PropTypes.arrayOf(PropTypes.number).isRequired,
      })
    ).isRequired,
  }).isRequired,
};

const LoopingScene = () => {
  const time = useTransform(useTime(), (seconds) => seconds * 1000);

  return <FullStackAppsScene time={time} timeline={TIMELINE} />;
};

const FullStackApps = () => (
  <Timeline duration={TIMELINE.duration / 1000}>
    <Stripes />
    <Canvas>
      <LoopGroup>
        <LoopingScene />
      </LoopGroup>
    </Canvas>
  </Timeline>
);

export default FullStackApps;
