import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import "./OnAir.scss";
import { Hints, MorseContext } from "../context/MorseContext";
import { useAudioContext } from "../context/AudioContext";
import { useProgress } from "../context/ProgressContext";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { initCode } from "../hooks/useAudio";
import {
  alphaToMorse,
  calculateMorseUnitLength,
} from "../data/alphaToMorse";
import {
  ConversationNode,
  conversationChars,
  conversations,
  matchReply,
  Reply,
  StationInfo,
} from "../data/conversations";
import { defaultStats, Stats } from "../data/DataSources";
import {
  recommendedStreamLevel,
  StreamLevel,
  streamLevelIds,
  streamLevels,
} from "../data/streamCopy";
import { buildSchedule } from "../morse/timing";
import { charMastery, lessonChars, Progress } from "../progress/progress";
import { calculateWPM } from "../utils/utils";
import { MorseKeys } from "./MorseKeys";
import { PracticeTabs } from "./Send";
import {
  ChatIcon,
  EyeIcon,
  ReceiveLineIcon,
  ReplayIcon,
} from "../icons/LineIcons";
import {
  ChoiceCards,
  OptionRow,
  Segmented,
  SetupHeading,
} from "./PracticeSetup";
import { SessionResults } from "./SessionResults";
import { StreamChoice, StreamCopy } from "./StreamCopy";

enum Kinds {
  Chat = "Conversation",
  StreamCopy = "Stream copy",
}

const kindHints: Record<Kinds, string> = {
  [Kinds.Chat]: "A station calls, you key your replies, and it answers.",
  [Kinds.StreamCopy]: "Lines play one after another. Type what you hear.",
};

const kindIcons: Record<Kinds, React.ReactNode> = {
  [Kinds.Chat]: <ChatIcon />,
  [Kinds.StreamCopy]: <ReceiveLineIcon />,
};

// One setting for how hard a conversation is: how much of the station's
// line you see, and how much help you get with your reply
enum ChatLevels {
  Easy = "Easy",
  Medium = "Medium",
  Hard = "Hard",
}

const chatLevelHints: Record<ChatLevels, string> = {
  [ChatLevels.Easy]:
    "The station's words appear as they're sent, and your reply is shown for you to key.",
  [ChatLevels.Medium]:
    "The station's words appear once each is sent. Pick a reply, then key it.",
  [ChatLevels.Hard]:
    "Copy the station by ear, then key a reply of your own. Send K or pause to hand over.",
};

type Reveal = "live" | "words" | "hidden";
type Style = "guided" | "choice" | "free";

const chatLevelSpecs: Record<ChatLevels, { reveal: Reveal; style: Style }> = {
  [ChatLevels.Easy]: { reveal: "live", style: "guided" },
  [ChatLevels.Medium]: { reveal: "words", style: "choice" },
  [ChatLevels.Hard]: { reveal: "hidden", style: "free" },
};

const streamChoices: { id: string; label: string }[] = [
  { id: "auto", label: "Auto" },
  ...streamLevelIds.map((id) => ({
    id: String(id),
    label: streamLevels[id].name,
  })),
];

type Mark = "ok" | "bad";

type Bubble = {
  id: number;
  who: "station" | "me";
  text: string;
  // One per character keyed or typed so far (spaces excluded)
  marks?: Mark[];
  // Station lines: how many characters are visible
  shown?: number;
  // Free replies have no target to mark against
  free?: boolean;
};

type Turn =
  | { type: "station" }
  | { type: "choose"; replies: Reply[] }
  // Key a known reply
  | { type: "target"; reply?: Reply }
  | { type: "free" }
  | { type: "done" };

// How long a pause ends a free reply
const freeHandoverMs = 2800;
const maxBubbles = 40;

export const OnAir = () => {
  const { settings, phase, setPhase, setStats, setSessionLabel, setAutoHints } =
    useContext(MorseContext);
  const { playMorse, stopMorse, isPlaying } = useAudioContext();
  const { progress, record, addTime } = useProgress();

  // ========== Setup =========== //
  const [storedKind, setKind] = useLocalStorage<Kinds>(
    "onAirFormat",
    Kinds.Chat,
  );
  const kind = Object.values(Kinds).includes(storedKind)
    ? storedKind
    : Kinds.Chat;
  const [storedChatLevel, setChatLevel] = useLocalStorage<ChatLevels>(
    "onAirChatLevel",
    ChatLevels.Easy,
  );
  const chatLevel = Object.values(ChatLevels).includes(storedChatLevel)
    ? storedChatLevel
    : ChatLevels.Easy;
  const { reveal, style } = chatLevelSpecs[chatLevel];
  const [streamChoice, setStreamChoice] = useLocalStorage<string>(
    "streamLevel",
    "auto",
  );
  const streamChoiceValue: StreamChoice = streamChoices.some(
    (c) => c.id === streamChoice && c.id !== "auto",
  )
    ? (Number(streamChoice) as StreamLevel)
    : "auto";
  // Static, fading and another station, at the hardest levels
  const [radio, setRadio] = useLocalStorage("radioConditions", false);
  const radioOffered =
    kind === Kinds.Chat
      ? chatLevel === ChatLevels.Hard
      : streamChoiceValue === "auto" || streamChoiceValue === 4;
  const [scriptId, setScriptId] = useLocalStorage(
    "onAirScript",
    conversations[0].id,
  );
  const script =
    conversations.find((c) => c.id === scriptId) ?? conversations[0];

  // Characters in a script that the lessons haven't reached yet
  const newCharsByScript = useMemo(() => {
    const learned = new Set(
      lessonChars(Math.max(progress.lesson.send, progress.lesson.receive)),
    );
    return Object.fromEntries(
      conversations.map((c) => [
        c.id,
        conversationChars(c).filter(
          (char) =>
            !learned.has(char) &&
            charMastery(progress, "send", char) === "new" &&
            charMastery(progress, "receive", char) === "new",
        ),
      ]),
    );
  }, [progress]);

  // ========== Session =========== //
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [turn, setTurn] = useState<Turn>({ type: "done" });
  const turnRef = useRef(turn);
  turnRef.current = turn;
  const bubblesRef = useRef(bubbles);
  bubblesRef.current = bubbles;

  // Bumped whenever a session starts or stops, so that anything still
  // waiting on audio or a timer from an older session gives up
  const sessionRef = useRef(0);
  const timersRef = useRef<number[]>([]);
  const nextIdRef = useRef(1);
  const statsRef = useRef<Stats>(defaultStats);
  const turnStartRef = useRef<number | null>(null);
  const activeMsRef = useRef(0);
  const turnsDoneRef = useRef(0);
  const freeTimerRef = useRef<number | null>(null);
  // The station line being answered
  const nodeRef = useRef<ConversationNode | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  function later(fn: () => void, ms: number) {
    const session = sessionRef.current;
    const timer = window.setTimeout(() => {
      if (session === sessionRef.current) fn();
    }, ms);
    timersRef.current.push(timer);
    return timer;
  }

  function clearTimers() {
    timersRef.current.forEach((timer) => clearTimeout(timer));
    timersRef.current = [];
    freeTimerRef.current = null;
  }

  function addBubble(bubble: Omit<Bubble, "id">) {
    const id = nextIdRef.current++;
    setBubbles((prev) => [...prev, { ...bubble, id }].slice(-maxBubbles));
    return id;
  }

  function updateBubble(id: number, change: (bubble: Bubble) => Bubble) {
    setBubbles((prev) => prev.map((b) => (b.id === id ? change(b) : b)));
  }

  function pushStats(change: Partial<Stats>) {
    const next = { ...statsRef.current, ...change };
    const total = next.correct + next.incorrect;
    next.accuracy = total === 0 ? 0 : (next.correct / total) * 100;
    next.wpm =
      activeMsRef.current > 0
        ? calculateWPM(activeMsRef.current, next.unitLength)
        : 0;
    statsRef.current = next;
    setStats(next);
  }

  // Time spent on your own turns only, for WPM
  function closeTurnClock(text: string) {
    if (turnStartRef.current !== null) {
      activeMsRef.current += performance.now() - turnStartRef.current;
      turnStartRef.current = null;
    }
    pushStats({
      unitLength:
        statsRef.current.unitLength +
        calculateMorseUnitLength(alphaToMorse(text)),
    });
  }

  // ---------- The station's turn ---------- //
  // Plays a line and reveals its text in step with the sound.
  // Resolves when it has finished (or the session has moved on).
  async function stationSend(text: string) {
    const session = sessionRef.current;
    const id = addBubble({ who: "station", text, shown: 0 });
    const { UnitTime, Farnsworth } = settingsRef.current;

    if (reveal !== "hidden") {
      for (let i = 0; i < text.length; i++) {
        if (text[i] === " ") continue;

        const wordEnd = text.indexOf(" ", i);
        const upTo =
          reveal === "words"
            ? wordEnd === -1
              ? text.length
              : wordEnd
            : i + 1;

        // When the last element of this character (or word) has sounded
        const at = buildSchedule(
          alphaToMorse(text.slice(0, upTo)),
          UnitTime,
          Farnsworth,
        ).duration;

        later(
          () =>
            updateBubble(id, (b) => ({
              ...b,
              shown: Math.max(b.shown ?? 0, upTo),
            })),
          at,
        );
      }
    }

    await playMorse(alphaToMorse(text), {
      conditions: radio && chatLevel === ChatLevels.Hard,
    });

    if (session === sessionRef.current && reveal !== "hidden") {
      updateBubble(id, (b) => ({ ...b, shown: text.length }));
    }

    return id;
  }

  async function stationTurn(nodeId: string) {
    const session = sessionRef.current;
    const node = script.nodes[nodeId];
    if (!node) return finish();
    nodeRef.current = node;

    setTurn({ type: "station" });
    await stationSend(node.station);
    if (session !== sessionRef.current) return;

    turnsDoneRef.current += 1;
    pushStats({ charsDone: turnsDoneRef.current });

    const replies = node.replies ?? [];
    if (replies.length === 0) {
      later(finish, 900);
    } else if (style === "free") {
      addBubble({ who: "me", text: "", free: true });
      setTurn({ type: "free" });
    } else if (style === "choice" && replies.length > 1) {
      setTurn({ type: "choose", replies });
    } else {
      startTarget(replies[0].text, replies[0]);
    }
  }

  // ---------- Your turn: a known target ---------- //
  function startTarget(text: string, reply?: Reply) {
    addBubble({ who: "me", text, marks: [] });
    setTurn({ type: "target", reply });
  }

  // Practice time: the gaps between keyed characters, leaving out pauses
  const lastKeyAtRef = useRef(0);
  function logKeyTime() {
    const now = performance.now();
    const since = now - lastKeyAtRef.current;
    lastKeyAtRef.current = now;
    if (since > 0 && since < 20000) addTime(since);
  }

  function onTargetChar(char: string) {
    const current = turnRef.current;
    if (current.type !== "target") return;
    logKeyTime();

    const bubble = bubblesRef.current[bubblesRef.current.length - 1];
    if (!bubble?.marks) return;

    const expected = bubble.text.replace(/ /g, "");
    const index = bubble.marks.length;
    if (index >= expected.length) return;

    if (turnStartRef.current === null) turnStartRef.current = performance.now();

    const isCorrect = char === expected[index];
    record("send", expected[index], isCorrect);

    pushStats(
      isCorrect
        ? { correct: statsRef.current.correct + 1 }
        : { incorrect: statsRef.current.incorrect + 1 },
    );

    const marks: Mark[] = [...bubble.marks, isCorrect ? "ok" : "bad"];
    // Kept current at once, in case two characters land in one frame
    bubblesRef.current = bubblesRef.current.map((b) =>
      b.id === bubble.id ? { ...b, marks } : b,
    );
    updateBubble(bubble.id, (b) => ({ ...b, marks }));

    if (marks.length === expected.length) {
      closeTurnClock(bubble.text);
      endTargetTurn(current);
    }
  }

  // Once you've answered, any hidden station text is shown for checking
  function revealStation() {
    setBubbles((prev) =>
      prev.map((b) =>
        b.who === "station" ? { ...b, shown: b.text.length } : b,
      ),
    );
  }

  function endTargetTurn(current: Extract<Turn, { type: "target" }>) {
    setTurn({ type: "station" });
    revealStation();

    if (current.reply?.next) {
      const next = current.reply.next;
      later(() => stationTurn(next), 700);
    } else {
      later(finish, 700);
    }
  }

  // ---------- Your turn: free reply ---------- //
  function onFreeChar(char: string) {
    if (turnRef.current.type !== "free") return;
    logKeyTime();
    if (turnStartRef.current === null) turnStartRef.current = performance.now();

    const bubble = bubblesRef.current[bubblesRef.current.length - 1];
    if (!bubble?.free) return;

    const text = bubble.text + char;
    bubblesRef.current = bubblesRef.current.map((b) =>
      b.id === bubble.id ? { ...b, text } : b,
    );
    updateBubble(bubble.id, (b) => ({ ...b, text }));
    pushStats({ correct: statsRef.current.correct + 1 });
    armHandover();
  }

  function onFreeWordGap() {
    if (turnRef.current.type !== "free") return;

    const bubble = bubblesRef.current[bubblesRef.current.length - 1];
    if (!bubble?.free || bubble.text === "" || bubble.text.endsWith(" ")) return;

    // A lone K at the end means "over"
    if (/(^| )K$/.test(bubble.text)) return handOver();

    const text = bubble.text + " ";
    bubblesRef.current = bubblesRef.current.map((b) =>
      b.id === bubble.id ? { ...b, text } : b,
    );
    updateBubble(bubble.id, (b) => ({ ...b, text }));
  }

  function armHandover() {
    if (freeTimerRef.current) clearTimeout(freeTimerRef.current);
    freeTimerRef.current = later(handOver, freeHandoverMs);
  }

  function handOver() {
    if (turnRef.current.type !== "free") return;
    if (freeTimerRef.current) clearTimeout(freeTimerRef.current);

    const bubble = bubblesRef.current[bubblesRef.current.length - 1];
    const sent = (bubble?.text ?? "").trim();
    if (sent === "") return;

    closeTurnClock(sent);

    const reply = nodeRef.current
      ? matchReply(nodeRef.current, sent)
      : undefined;

    setTurn({ type: "station" });
    revealStation();
    if (reply?.next) {
      const next = reply.next;
      later(() => stationTurn(next), 600);
    } else {
      later(finish, 600);
    }
  }

  // ---------- Start / stop ---------- //
  async function start() {
    await playMorse(initCode);

    sessionRef.current += 1;
    clearTimers();
    statsRef.current = { ...defaultStats, charsTotal: script.turns };
    activeMsRef.current = 0;
    turnStartRef.current = null;
    turnsDoneRef.current = 0;

    setBubbles([]);
    bubblesRef.current = [];
    setStats(statsRef.current);
    setPhase("guess");

    if (kind === Kinds.Chat) {
      setSessionLabel(["On Air", script.title]);
      later(() => stationTurn(script.start), 400);
    }
  }

  function finish() {
    setTurn({ type: "done" });
    setPhase("stats");
  }

  // Stopped from the header, or by leaving: tidy up
  useEffect(() => {
    if (phase === "standby" || phase === "stats") {
      sessionRef.current += 1;
      clearTimers();
      stopMorse();
      setTurn({ type: "done" });
    }
  }, [phase]);

  useEffect(() => {
    return () => {
      sessionRef.current += 1;
      clearTimers();
    };
  }, []);

  // ========== Input =========== //
  const isRunning = phase === "guess";
  const lastBubble = bubbles[bubbles.length - 1];

  // The character expected next, for the key's hint
  const expectedChar =
    isRunning && turn.type === "target" && lastBubble?.marks
      ? lastBubble.text.replace(/ /g, "")[lastBubble.marks.length]
      : undefined;
  const expectedMastery = expectedChar
    ? charMastery(progress, "send", expectedChar)
    : undefined;

  useEffect(() => {
    setAutoHints(
      expectedMastery === "known"
        ? Hints.Off
        : expectedMastery === "learning"
          ? Hints.Delayed
          : Hints.On,
    );
  }, [expectedMastery]);

  // Keep the newest line in view
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [bubbles, turn]);

  const usesKey = isRunning && (turn.type === "free" || turn.type === "target");
  const stationSending =
    isRunning && turn.type === "station" && isPlaying !== undefined;

  const status =
    turn.type === "choose"
      ? "Choose your reply"
      : turn.type === "target"
        ? "Your turn: key the reply"
        : turn.type === "free"
          ? "Your turn: key anything, then K"
          : stationSending
            ? "Station sending"
            : "Stand by";

  // ========== Setup =========== //
  if (!isRunning) {
    return (
      <div className="quiz on-air">
        <div className="quiz__content">
          <div className="practice-setup">
            <PracticeTabs />

            <SessionResults />

            <ChoiceCards
              label="Format"
              selected={kind}
              onSelect={(k) => {
                setPhase("standby");
                setKind(k);
              }}
              cards={Object.values(Kinds).map((k) => ({
                id: k,
                title: k,
                desc: kindHints[k],
                glyph: kindIcons[k],
              }))}
            />

            {kind === Kinds.Chat && (
              <>
                <SetupHeading>Level</SetupHeading>
                <Segmented
                  label="Level"
                  options={Object.values(ChatLevels).map((l) => ({
                    id: l,
                    label: l,
                  }))}
                  selected={chatLevel}
                  onSelect={setChatLevel}
                  hint={chatLevelHints[chatLevel]}
                />
                {radioOffered && (
                  <RadioToggle radio={radio} setRadio={setRadio} />
                )}

                <SetupHeading>Conversation</SetupHeading>
                <ChoiceCards
                  label="Conversation"
                  columns={1}
                  selected={script.id}
                  onSelect={setScriptId}
                  cards={conversations.map((c) => {
                    const fresh = newCharsByScript[c.id] ?? [];
                    return {
                      id: c.id,
                      title: c.title,
                      desc:
                        fresh.length === 0
                          ? c.desc
                          : `${c.desc}. New to you: ${fresh.slice(0, 6).join(" ")}${fresh.length > 6 ? "..." : ""}`,
                    };
                  })}
                />
              </>
            )}

            {kind === Kinds.StreamCopy && (
              <>
                <SetupHeading>Level</SetupHeading>
                <Segmented
                  label="Level"
                  options={streamChoices}
                  selected={streamChoice}
                  onSelect={setStreamChoice}
                  hint={
                    streamChoiceValue === "auto"
                      ? `Starts where you left off (${streamLevels[storedStreamAutoLevel(progress)].name}) and moves up or down as you go.`
                      : streamLevels[streamChoiceValue].desc
                  }
                />
                {radioOffered && (
                  <RadioToggle radio={radio} setRadio={setRadio} />
                )}
                <p className="on-air__keys-hint">
                  On a keyboard: Space plays the word again, Enter the whole
                  line, and Backspace undoes a letter.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="quiz__bottom">
          <button className="btn btn--large" onClick={start}>
            <span>Start</span>
          </button>
        </div>
      </div>
    );
  }

  // ========== Stream copy =========== //
  if (kind === Kinds.StreamCopy) {
    return (
      <div className="quiz on-air">
        <StreamCopy choice={streamChoiceValue} conditions={radio} />
      </div>
    );
  }

  // ========== Conversation =========== //
  return (
    <div className="quiz on-air">
      <div className="quiz__content">
        <StationCard
          title={script.title}
          station={script.station}
          heard={bubbles
            .filter((b) => b.who === "station" && (b.shown ?? 0) >= b.text.length)
            .map((b) => b.text)
            .join(" ")}
        />
        <div className="on-air__chat" ref={scrollRef}>
          <div className="on-air__chat__lines" aria-live="polite">
            {bubbles.map((bubble) => (
              <ChatBubble
                key={bubble.id}
                bubble={bubble}
                sending={
                  stationSending && bubble.id === lastStationId(bubbles)
                }
                onReveal={() =>
                  updateBubble(bubble.id, (b) => ({
                    ...b,
                    shown: b.text.length,
                  }))
                }
                onReplay={
                  turn.type !== "station" && bubble.who === "station"
                    ? () => playMorse(alphaToMorse(bubble.text))
                    : undefined
                }
              />
            ))}

            {turn.type === "choose" && (
              <div className="on-air__choices">
                {turn.replies.map((reply) => (
                  <button
                    key={reply.text}
                    className="btn btn--outlined"
                    onClick={() => startTarget(reply.text, reply)}
                  >
                    <span>{reply.text}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="quiz__bottom">
        <div className="on-air__status" aria-live="polite">
          <span
            className={clsx("stream__led", stationSending && "stream__led--on")}
            aria-hidden="true"
          />
          <span>{status}</span>
          <small>
            {Math.max(
              Math.min(
                turnsDoneRef.current + (turn.type === "station" ? 1 : 0),
                script.turns,
              ),
              1,
            )}
            /{script.turns}
          </small>
          {turn.type === "free" && (
            <button
              className="btn btn--outlined on-air__over"
              onClick={handOver}
              disabled={!lastBubble?.free || lastBubble.text.trim() === ""}
            >
              <span>Over</span>
            </button>
          )}
        </div>

        {/* Mounted for the whole session, so the key doesn't jump about */}
        <div className={clsx("on-air__key", !usesKey && "on-air__key--waiting")}>
          <MorseKeys
            hint={expectedChar ? alphaToMorse(expectedChar) : undefined}
            setGuess={(char) => {
              if (turnRef.current.type === "free") onFreeChar(char);
              else onTargetChar(char);
            }}
            onWordGap={onFreeWordGap}
          />
        </div>
      </div>
    </div>
  );
};

// Who's on the other end. The name and location fill in once you've
// copied the line that gives them.
const StationCard = ({
  title,
  station,
  heard,
}: {
  title: string;
  station?: StationInfo;
  heard: string;
}) => {
  if (!station) return null;
  const known = (value?: string) =>
    value !== undefined && heard.includes(value.toUpperCase());

  return (
    <div className="station-card">
      <div className="station-card__call">
        <small>{title}</small>
        <b>{station.call}</b>
      </div>
      {station.name !== undefined && (
        <div className="station-card__field">
          <small>Name</small>
          <span>{known(station.name) ? station.name : "?"}</span>
        </div>
      )}
      {station.qth !== undefined && (
        <div className="station-card__field">
          <small>Location</small>
          <span>{known(station.qth) ? station.qth : "?"}</span>
        </div>
      )}
    </div>
  );
};

const RadioToggle = ({
  radio,
  setRadio,
}: {
  radio: boolean;
  setRadio: (on: boolean) => void;
}) => (
  <OptionRow
    label="Radio conditions"
    options={["Off", "On"]}
    selected={radio ? "On" : "Off"}
    onSelect={(option) => setRadio(option === "On")}
    hint={
      radio
        ? "Static, slow fading and another station nearby, like a real band"
        : "A clean signal"
    }
  />
);

const lastStationId = (bubbles: Bubble[]) =>
  [...bubbles].reverse().find((b) => b.who === "station")?.id;

// Auto's level as stored, for the setup's hint
function storedStreamAutoLevel(progress: Progress): StreamLevel {
  try {
    const stored = JSON.parse(localStorage.getItem("streamAutoLevel") ?? "");
    if (streamLevelIds.includes(stored)) return stored;
  } catch {}
  return recommendedStreamLevel(progress.receive);
}

interface ChatBubbleProps {
  bubble: Bubble;
  sending: boolean;
  onReveal: () => void;
  onReplay?: () => void;
}

const ChatBubble = ({ bubble, sending, onReveal, onReplay }: ChatBubbleProps) => {
  if (bubble.who === "station") {
    const shown = bubble.shown ?? 0;
    const isHidden = shown < bubble.text.length;

    return (
      <div className={clsx("bubble bubble--station", sending && "bubble--sending")}>
        <small>
          <span className="bubble__led" aria-hidden="true" />
          Station
        </small>
        <div className="bubble__row">
          <div className="bubble__text">
            <span>
              {bubble.text.slice(0, shown)}
              <span className="bubble__pending">
                {bubble.text.slice(shown).replace(/[^ ]/g, "·")}
              </span>
            </span>
          </div>
          {!sending && isHidden && (
            <button
              className="bubble__action"
              onClick={onReveal}
              aria-label="Show the station's text"
            >
              <EyeIcon />
            </button>
          )}
          {!sending && onReplay && (
            <button
              className="bubble__action"
              onClick={onReplay}
              aria-label="Play this line again"
            >
              <ReplayIcon />
            </button>
          )}
        </div>
      </div>
    );
  }

  // Your own line: the target with each character marked as it's sent,
  // or (free replies) simply what you've keyed
  let sent = 0;
  const marks = bubble.marks ?? [];

  return (
    <div className="bubble bubble--me">
      <small>You</small>
      <div className="bubble__text">
        {bubble.free ? (
          <span>
            {bubble.text}
            <span className="bubble__caret" />
          </span>
        ) : (
          <span>
            {[...bubble.text].map((char, i) => {
              if (char === " ") return " ";
              const index = sent++;
              const mark = marks[index];

              return (
                <span
                  key={i}
                  className={clsx(
                    mark ? `bubble__char--${mark}` : "bubble__char--todo",
                    index === marks.length && "bubble__char--next",
                  )}
                >
                  {char}
                </span>
              );
            })}
          </span>
        )}
      </div>
    </div>
  );
};
