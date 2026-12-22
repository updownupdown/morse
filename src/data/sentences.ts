// Plain sentences to send and copy, and a maker of on-air style lines.
// Everything here uses only characters that have a Morse code.

export const sentences = [
  "THE TRAIN LEAVES AT NOON",
  "SEND MORE COFFEE",
  "ALL IS WELL HERE",
  "MEET ME AT THE STATION",
  "THE SHIP SAILS AT DAWN",
  "RAIN IS ON THE WAY",
  "PLEASE CALL HOME",
  "WE ARRIVE ON FRIDAY",
  "THE KEY IS UNDER THE MAT",
  "GOOD LUCK TO YOU",
  "HOLD THE LINE",
  "THE WIRE IS DOWN",
  "SNOW IN THE NORTH PASS",
  "BRING A WARM COAT",
  "THE MOON IS FULL TONIGHT",
  "SEE YOU IN THE MORNING",
  "LIGHTS OUT AT TEN",
  "THE BRIDGE IS CLOSED",
  "WAIT FOR MY SIGNAL",
  "TEA IS AT FOUR",
  "NO NEWS IS GOOD NEWS",
  "KEEP A STEADY HAND",
  "THE MAIL CAME EARLY",
  "TURN LEFT AT THE MILL",
  "HAPPY BIRTHDAY TO YOU",
  "THE RIVER IS RISING",
  "PAY ON ARRIVAL",
  "LISTEN FOR THE BELL",
  "SUPPER IS READY",
  "FAIR WINDS AND CALM SEAS",
  "THE DOG IS ASLEEP",
  "I WILL CALL YOU LATER",
  "THE SUN IS OUT TODAY",
  "WE NEED MORE BREAD",
  "THE DOOR IS OPEN",
  "SHE PLAYS THE PIANO",
  "THE BUS IS LATE AGAIN",
  "OPEN THE WINDOW PLEASE",
  "MY BIKE HAS A FLAT TIRE",
  "THE CAT SAT BY THE FIRE",
  "WE WALKED TO THE PARK",
  "THE SOUP IS HOT",
  "HE READ THE NEWS",
  "THE BIRDS SING AT DAWN",
  "IT IS COLD OUTSIDE",
  "THE GAME STARTS AT SIX",
  "PLEASE SHUT THE GATE",
  "THE LAKE IS CALM",
  "I LOST MY KEYS",
  "THE SHOP IS CLOSED",
  "WE HAD FISH FOR DINNER",
  "THE BOAT IS IN THE HARBOR",
  "MY FRIEND IS COMING OVER",
  "THE TREES ARE TALL",
  "THE WIND IS STRONG TODAY",
  "LET US GO FOR A WALK",
  "THE BOOK IS ON THE TABLE",
  "THE CLOCK IS SLOW",
  "THE ROAD IS WET",
  "I LIKE GREEN APPLES",
  "THE BABY IS ASLEEP",
  "WE PAINTED THE FENCE",
  "THE STARS ARE BRIGHT",
  "TAKE THE NEXT EXIT",
  "THE MILK IS IN THE FRIDGE",
  "SHE WROTE A LETTER",
  "THE FIELD IS FULL OF SHEEP",
  "THE KETTLE IS ON",
  "WE CAMPED BY THE RIVER",
  "THE PHONE IS RINGING",
  "HE FIXED THE RADIO",
  "THE GARDEN NEEDS WATER",
  "THE PLANE LANDS AT NINE",
  "BRING YOUR UMBRELLA",
  "THE HILL IS STEEP",
  "WE SAW A RED FOX",
  "THE LAMP IS BROKEN",
  "COME IN AND SIT DOWN",
  "THE FOG IS LIFTING",
  "THE PARTY IS ON SATURDAY",
  "THE COFFEE IS STRONG",
  "WE LEFT EARLY",
  "THE CAR WILL NOT START",
  "SHE FOUND A SHELL",
  "THE TIDE IS GOING OUT",
  "THE STORE OPENS AT EIGHT",
  "THE ROOF NEEDS FIXING",
  "THE BEES ARE BUSY",
  "WE ARE ALMOST THERE",
  "THE SKY IS CLEAR",
  "THE CAKE IS IN THE OVEN",
  "HE RAN TO THE CORNER",
  "THE SNOW IS DEEP",
  "THE BAND PLAYED LATE",
  "THANK YOU FOR THE GIFT",
  "THE CHILDREN ARE AT SCHOOL",
  "THE NIGHT IS QUIET",
  "WE CAUGHT THREE FISH",
  "THE ANTENNA IS UP",
  "THE BATTERY IS LOW",
];

// ========== On-air lines ========== //
// The short forms real stations use: callsigns, signal reports, names,
// places and the weather, with numbers mixed in.

const prefixes = ["W", "K", "N", "VE", "G", "DL", "F", "EA", "JA", "VK", "ZL", "PA"];
const names = ["BOB", "ANN", "JIM", "SUE", "TOM", "LIZ", "DAN", "EVA", "RAY", "MAX", "KAY", "LEE", "JOE", "AMY", "SAM"];
const places = ["BOSTON", "DENVER", "OTTAWA", "LONDON", "BERLIN", "PARIS", "MADRID", "TOKYO", "SYDNEY", "OSLO", "DUBLIN", "AUSTIN", "SEATTLE", "QUEBEC"];
const weather = ["SUNNY", "CLOUDY", "RAIN", "SNOW", "FOGGY", "WINDY", "CLEAR"];
const rigs = ["5W", "10W", "50W", "100W"];
const antennas = ["DIPOLE", "VERTICAL", "YAGI", "WIRE", "LOOP"];

export function callsign(random: () => number = Math.random) {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
  const letter = () => String.fromCharCode(65 + Math.floor(random() * 26));
  const suffix = Array.from({ length: 2 + Math.floor(random() * 2) }, letter);
  return `${pick(prefixes)}${Math.floor(random() * 10)}${suffix.join("")}`;
}

export function radioLine(random: () => number = Math.random) {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
  const call = callsign(random);
  const other = callsign(random);
  const rst = `5${pick(["5", "7", "9"])}${pick(["9", "9", "8"])}`;
  const temp = 2 + Math.floor(random() * 28);

  const templates = [
    () => `CQ CQ DE ${call} ${call} K`,
    () => `${other} DE ${call} GM UR RST ${rst} ${rst}`,
    () => `NAME HR IS ${pick(names)} ${pick(names)}`,
    () => `QTH IS ${pick(places)} ${pick(places)}`,
    () => `WX HR ${pick(weather)} ES ${temp}C`,
    () => `RIG HR ${pick(rigs)} ES ${pick(antennas)}`,
    () => `TNX FER CALL ${pick(names)} UR ${rst}`,
    () => `TNX QSO HPE CU AGN 73 ${other} DE ${call}`,
    () => `QRZ DE ${call} K`,
    () => `${call} DE ${other} R TNX ES 73`,
  ];

  return pick(templates)();
}
