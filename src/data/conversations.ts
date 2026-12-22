// Scripted, branching conversations for On Air. Plain data, so the mode
// works offline. Each node is one line from the station; its replies are
// what you can send back, and where each one leads.

export type Reply = {
  text: string;
  // The node the station moves to; omitted = the conversation ends
  next?: string;
  // In free replies: words that pick this branch
  keywords?: string[];
};

export type ConversationNode = {
  station: string;
  replies?: Reply[];
};

// Who the station is, for the card at the top of the screen. The name
// and location appear once a station line containing them is copied.
export type StationInfo = {
  call: string;
  name?: string;
  qth?: string;
};

export type Conversation = {
  id: string;
  title: string;
  desc: string;
  station?: StationInfo;
  start: string;
  // Roughly how many exchanges, for the progress bar
  turns: number;
  nodes: Record<string, ConversationNode>;
};

export const conversations: Conversation[] = [
  {
    id: "small-talk",
    station: { call: "G4KTL", name: "ANN", qth: "LEEDS" },
    title: "Small talk",
    desc: "A friendly chat with short replies",
    start: "hello",
    turns: 5,
    nodes: {
      hello: {
        station: "GM HOW ARE YOU",
        replies: [
          { text: "FINE TNX", next: "name", keywords: ["FINE", "GOOD", "WELL", "OK", "GREAT"] },
          { text: "TIRED", next: "tired", keywords: ["TIRED", "BAD", "SICK", "SLEEPY"] },
        ],
      },
      tired: {
        station: "SORRY OM. GET SOME REST",
        replies: [{ text: "WILL DO", next: "name" }],
      },
      name: {
        station: "NAME HR IS ANN. WHAT IS UR NAME",
        replies: [
          { text: "NAME IS SAM", next: "weather", keywords: ["NAME", "SAM"] },
          { text: "CALL ME AL", next: "weather", keywords: ["CALL", "AL"] },
        ],
      },
      weather: {
        station: "NICE TO MEET U. QTH LEEDS. HOW IS UR WX",
        replies: [
          { text: "SUNNY ES WARM", next: "sunny", keywords: ["SUN", "WARM", "HOT", "CLEAR", "NICE"] },
          { text: "RAIN ES COLD", next: "rain", keywords: ["RAIN", "COLD", "SNOW", "WET", "WIND"] },
        ],
      },
      sunny: {
        station: "LUCKY U. RAIN HR ALL DAY",
        replies: [{ text: "TOO BAD", next: "bye" }],
      },
      rain: {
        station: "SAME HR. GOOD DAY FOR RADIO",
        replies: [{ text: "VERY TRUE", next: "bye" }],
      },
      bye: {
        station: "MUST GO NOW. 73",
        replies: [{ text: "73 CUL", next: "end" }],
      },
      end: { station: "CUL" },
    },
  },
  {
    id: "radio-contact",
    station: { call: "W1AW", name: "JOE", qth: "BOSTON" },
    title: "Radio contact",
    desc: "A real amateur exchange: call, report, name, location",
    start: "cq",
    turns: 6,
    nodes: {
      cq: {
        station: "CQ CQ DE W1AW K",
        replies: [{ text: "W1AW DE K7QA K", next: "report" }],
      },
      report: {
        station: "K7QA DE W1AW GM UR RST 579",
        replies: [
          { text: "R TNX UR RST 599", next: "name", keywords: ["599", "5NN"] },
          { text: "R TNX UR RST 559", next: "weak", keywords: ["559", "449", "339"] },
        ],
      },
      weak: {
        station: "TNX. QSB HR TODAY",
        replies: [{ text: "R QRM TOO", next: "name" }],
      },
      name: {
        station: "NAME HR IS JOE. QTH BOSTON",
        replies: [
          { text: "NAME HR IS SAM", next: "qth", keywords: ["NAME"] },
          { text: "OP SAM", next: "qth", keywords: ["OP"] },
        ],
      },
      qth: {
        station: "TNX SAM. UR QTH?",
        replies: [
          { text: "QTH SEATTLE", next: "rig", keywords: ["SEATTLE"] },
          { text: "QTH TORONTO", next: "rig", keywords: ["TORONTO"] },
        ],
      },
      rig: {
        station: "FB. RIG HR 100W ES DIPOLE",
        replies: [
          { text: "RIG HR QRP 5W", next: "bye", keywords: ["QRP", "5W"] },
          { text: "RIG HR 50W ES VERT", next: "bye", keywords: ["50W", "VERT"] },
        ],
      },
      bye: {
        station: "FB SIG. TNX QSO 73",
        replies: [{ text: "TNX QSO 73 SK", next: "end" }],
      },
      end: { station: "73 SK" },
    },
  },
  {
    id: "ship-to-shore",
    station: { call: "VEGA", name: "SHIP VEGA" },
    title: "Ship to shore",
    desc: "Guide a ship into harbour through the fog",
    start: "call",
    turns: 6,
    nodes: {
      call: {
        station: "HARBOR DE SHIP VEGA K",
        replies: [{ text: "VEGA DE HARBOR GO", next: "fog" }],
      },
      fog: {
        station: "THICK FOG. NEED A PILOT",
        replies: [
          { text: "PILOT ON THE WAY", next: "position", keywords: ["PILOT", "WAY", "YES"] },
          { text: "WAIT AT ANCHOR", next: "anchor", keywords: ["WAIT", "ANCHOR", "NO"] },
        ],
      },
      anchor: {
        station: "R. AT ANCHOR NOW",
        replies: [{ text: "PILOT AT DAWN", next: "position" }],
      },
      position: {
        station: "WE ARE 2 MILES EAST OF LIGHT",
        replies: [
          { text: "STEER WEST SLOW", next: "depth", keywords: ["WEST", "SLOW"] },
          { text: "HOLD UR COURSE", next: "depth", keywords: ["HOLD", "COURSE"] },
        ],
      },
      depth: {
        station: "R. WHAT IS TIDE",
        replies: [
          { text: "HIGH TIDE AT 6", next: "berth", keywords: ["HIGH"] },
          { text: "LOW TIDE AT 9", next: "berth", keywords: ["LOW"] },
        ],
      },
      berth: {
        station: "TNX. WHICH BERTH",
        replies: [
          { text: "BERTH 4 NORTH PIER", next: "end", keywords: ["4", "NORTH"] },
          { text: "BERTH 7 SOUTH PIER", next: "end", keywords: ["7", "SOUTH"] },
        ],
      },
      end: { station: "R. SEE U IN PORT. OUT" },
    },
  },
  {
    id: "telegram-office",
    station: { call: "OFFICE", name: "TOM" },
    title: "Telegram office",
    desc: "Take down a customer's telegram and send it on",
    start: "open",
    turns: 5,
    nodes: {
      open: {
        station: "OFFICE OPEN? HAVE A TELEGRAM",
        replies: [{ text: "OPEN. GO AHEAD", next: "to" }],
      },
      to: {
        station: "TO MRS ADA REED, YORK",
        replies: [{ text: "TO ADA REED YORK", next: "body" }],
      },
      body: {
        station: "ARRIVE FRIDAY NOON. MEET TRAIN",
        replies: [
          { text: "ARRIVE FRIDAY NOON MEET TRAIN", next: "sign", keywords: ["ARRIVE", "FRIDAY"] },
          { text: "AGN PSE", next: "again", keywords: ["AGN", "AGAIN", "REPEAT", "?"] },
        ],
      },
      again: {
        station: "ARRIVE FRIDAY NOON. MEET TRAIN",
        replies: [{ text: "ARRIVE FRIDAY NOON MEET TRAIN", next: "sign" }],
      },
      sign: {
        station: "SIGNED TOM. HOW MANY WORDS",
        replies: [
          { text: "9 WORDS", next: "cost", keywords: ["9", "NINE"] },
          { text: "12 WORDS", next: "recount", keywords: ["12", "TWELVE"] },
        ],
      },
      recount: {
        station: "COUNT AGN PSE",
        replies: [{ text: "9 WORDS", next: "cost" }],
      },
      cost: {
        station: "R. COST IS 45 CENTS",
        replies: [{ text: "PAID. SENT AT 1030", next: "end" }],
      },
      end: { station: "TNX. GOOD DAY" },
    },
  },
  {
    id: "contest",
    title: "Contest QSO",
    desc: "Quick and to the point: report and serial number",
    station: { call: "K3LR" },
    start: "cq",
    turns: 4,
    nodes: {
      cq: {
        station: "CQ TEST K3LR",
        replies: [{ text: "K7QA", next: "exchange" }],
      },
      exchange: {
        station: "K7QA 5NN 147",
        replies: [
          { text: "TU 5NN 23", next: "end", keywords: ["5NN", "TU", "599"] },
          { text: "AGN NR?", next: "repeat", keywords: ["AGN", "NR", "?"] },
        ],
      },
      repeat: {
        station: "NR 147 147",
        replies: [{ text: "TU 5NN 23", next: "end" }],
      },
      end: { station: "TU K3LR TEST" },
    },
  },
  {
    id: "park",
    title: "Park activation",
    desc: "Work a station on the air from a park",
    station: { call: "N0POT", name: "LIZ", qth: "YOSEMITE" },
    start: "cq",
    turns: 5,
    nodes: {
      cq: {
        station: "CQ POTA DE N0POT K",
        replies: [{ text: "N0POT DE K7QA", next: "report" }],
      },
      report: {
        station: "K7QA GM UR 559 559 PARK YOSEMITE",
        replies: [
          { text: "R UR 579 TNX", next: "name", keywords: ["579", "599", "559", "R"] },
          { text: "QRS PSE", next: "slow", keywords: ["QRS", "SLOW"] },
        ],
      },
      slow: {
        station: "QRS. UR 559 559. PARK YOSEMITE",
        replies: [{ text: "R UR 579 TNX", next: "name" }],
      },
      name: {
        station: "NAME LIZ. RUNNING 5W ON BATTERY",
        replies: [
          { text: "FB LIZ. NAME SAM", next: "bye", keywords: ["NAME", "FB"] },
          { text: "WOW 5W FB", next: "bye", keywords: ["5W", "WOW"] },
        ],
      },
      bye: {
        station: "TNX FER PARK QSO. 73",
        replies: [{ text: "73 GL", next: "end" }],
      },
      end: { station: "73 SK" },
    },
  },
  {
    id: "weather-net",
    title: "Weather net",
    desc: "Check in to an evening net and pass a weather report",
    station: { call: "NET", name: "BOB", qth: "DENVER" },
    start: "open",
    turns: 5,
    nodes: {
      open: {
        station: "QST DE NET. NCS IS BOB IN DENVER. CHECK IN",
        replies: [{ text: "K7QA", next: "ack" }],
      },
      ack: {
        station: "K7QA GE. UR WX?",
        replies: [
          { text: "CLEAR 12C WIND LOW", next: "temp", keywords: ["CLEAR", "SUN", "LOW"] },
          { text: "RAIN 8C WIND HIGH", next: "storm", keywords: ["RAIN", "STORM", "HIGH"] },
        ],
      },
      storm: {
        station: "R. ANY FLOODING?",
        replies: [
          { text: "NO FLOODING", next: "temp", keywords: ["NO"] },
          { text: "ROAD CLOSED", next: "temp", keywords: ["ROAD", "YES", "CLOSED"] },
        ],
      },
      temp: {
        station: "TNX. ANY TRAFFIC?",
        replies: [
          { text: "NO TRAFFIC", next: "end", keywords: ["NO", "NIL"] },
          { text: "QSP 1", next: "traffic", keywords: ["QSP", "1", "YES"] },
        ],
      },
      traffic: {
        station: "GO AHEAD WITH TRAFFIC",
        replies: [{ text: "ALL SAFE HR. NO HELP NEEDED", next: "end" }],
      },
      end: { station: "TNX K7QA. NET CLOSED 73" },
    },
  },
  {
    id: "lost-hiker",
    title: "Search and rescue",
    desc: "Relay a lost hiker's position to base",
    station: { call: "TEAM 2" },
    start: "call",
    turns: 6,
    nodes: {
      call: {
        station: "BASE DE TEAM 2. HIKER FOUND",
        replies: [{ text: "R. IS HIKER OK?", next: "status" }],
      },
      status: {
        station: "COLD BUT OK. ANKLE HURT",
        replies: [
          { text: "CAN HE WALK?", next: "walk", keywords: ["WALK", "MOVE"] },
          { text: "SEND STRETCHER", next: "stretcher", keywords: ["STRETCHER", "CARRY"] },
        ],
      },
      walk: {
        station: "NO. NEED STRETCHER",
        replies: [{ text: "SEND STRETCHER", next: "stretcher" }],
      },
      stretcher: {
        station: "R. UR POSITION?",
        replies: [{ text: "NEAR RIDGE CAMP", next: "name" }],
      },
      name: {
        station: "HIKER NAME IS ROSE. AGE 34",
        replies: [
          { text: "R ROSE 34", next: "eta", keywords: ["ROSE", "34", "R"] },
          { text: "AGN NAME", next: "repeat", keywords: ["AGN", "?"] },
        ],
      },
      repeat: {
        station: "ROSE ROSE. 34",
        replies: [{ text: "R ROSE 34", next: "eta" }],
      },
      eta: {
        station: "TEAM 3 THERE IN 40 MIN",
        replies: [{ text: "R. WILL WAIT. OUT", next: "end" }],
      },
      end: { station: "BASE OUT" },
    },
  },
  {
    id: "dx",
    title: "DX contact",
    desc: "A short exchange with a distant station",
    station: { call: "JA1XYZ", name: "KEN", qth: "TOKYO" },
    start: "cq",
    turns: 4,
    nodes: {
      cq: {
        station: "CQ DX CQ DX DE JA1XYZ K",
        replies: [{ text: "JA1XYZ DE K7QA K7QA K", next: "report" }],
      },
      report: {
        station: "K7QA UR 449 QSB. NAME KEN QTH TOKYO",
        replies: [
          { text: "R KEN UR 559 QTH SEATTLE", next: "qsl", keywords: ["559", "KEN", "R"] },
          { text: "QRZ? AGN PSE", next: "again", keywords: ["AGN", "QRZ", "?"] },
        ],
      },
      again: {
        station: "UR 449. KEN. TOKYO",
        replies: [{ text: "R KEN UR 559 QTH SEATTLE", next: "qsl" }],
      },
      qsl: {
        station: "TNX. QSL VIA BURO. 73",
        replies: [{ text: "QSL VIA BURO. 73 TU", next: "end" }],
      },
      end: { station: "TU 73" },
    },
  },
];

// Every character a conversation asks you to send or copy
export function conversationChars(conversation: Conversation) {
  const chars = new Set<string>();

  Object.values(conversation.nodes).forEach((node) => {
    [node.station, ...(node.replies ?? []).map((r) => r.text)].forEach(
      (text) => [...text].forEach((c) => c !== " " && chars.add(c)),
    );
  });

  return [...chars];
}

// In free replies: the branch whose keywords appear in what was sent,
// or the first reply's branch when nothing matches
export function matchReply(node: ConversationNode, sent: string) {
  const replies = node.replies ?? [];
  const text = sent.toUpperCase();

  return (
    replies.find((reply) =>
      (reply.keywords ?? []).some((keyword) => text.includes(keyword)),
    ) ?? replies[0]
  );
}
