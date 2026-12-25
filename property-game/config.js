// Seats at the table.
export const PLAYERS = { min: 2, max: 4 };
// offerWaitMs: how long a computer player holds its turn for an open trade offer (then it takes its own back, or rolls).
// offerHoldMs: the longest it holds one turn, however many offers are made.
// sellBackPercent: of a building's cost. mortgagePercent and buyBackPercent: of a place's price. jailTries: failed rolls before you must pay.
// jailDoubles: doubles in a row that send you to jail. bidSteps: the raises offered in an auction.
// rollFirst: everyone rolls two dice to see who goes first (otherwise the first seat starts).
// rounds: the game ends after this many; 0 means no limit (it ends when everyone votes, or one player is left).
export const RULES = { offerWaitMs: 30000, offerHoldMs: 90000, startCash: 1500, startPay: 200, jailFee: 50, jailTries: 3, jailDoubles: 3, sellBackPercent: 50, mortgagePercent: 50, buyBackPercent: 55, bidSteps: [10, 50], rounds: 0, waterRent: [40, 80, 160], fullSet: 2, pickPieces: true, rollFirst: true, levelRent: [1, 5, 12, 25, 35] };
// Computer players: cash they keep back, and the most they bid as a share of a place's worth.
export const BOT = { reserve: 150, bidOwnSet: 0.75, bidBlock: 1.2, bidOther: 0.9 };
// How long pieces take to move, in milliseconds: the dice, each space, and the longest whole walk.
export const PACE = { dice: 900, step: 200, walk: 2800 };
export const LEVELS = ['Tent', 'Camper', 'Cabin', 'Lodge'];
export const RUNS = { 'Ski Cooper': ['Green', 'Blue', 'Black', 'Double Black'] };
const P = (name, price, set) => ({ type: 'place', name, price, set, rent: price / 10, cost: price / 2 });
const W = name => ({ type: 'water', name, price: 200, set: 9, cost: 0 });
const C = (deck, name = deck) => ({ type: 'card', deck, name });
const F = (name, amount) => ({ type: 'fee', name, amount });
const S = 'Strike it Rich', T = '10th Mountain Cache';
const X = (type, name) => ({ type, name });
export const PIECES = ['Mine car', 'Ski', 'Chipmunk', 'Coffee cup', 'Book', 'Fire pit', 'Railroad car'];
export const COLORS = ['#8b5a2b','#a8dcf0','#f08a24','#93d070','#c9302c','#1f6b38','#f5d33b','#f08cbb','#6a3d9a','#1d6080'];
// Each set is named for its color, to match the family's paper board (9 is the waters).
export const SETS = ['Brown', 'Light Blue', 'Orange', 'Light Green', 'Red', 'Dark Green', 'Yellow', 'Pink', 'Purple', 'Waters'];
export const BOARD = [
  X('start','Start'), P('Dollar Store',60,0), C(T,'Cemetery'), P('Ace Hardware',70,0), F('Parking Lot',75), W('Twin Lakes'),
  P('Grateful Paws',80,1), C(S), P("Earl's",100,1), P('National Fish Hatchery',110,1),
  X('jail','County Jail'), P('Elks Club',120,2), C(S,'Dog Park'), P('Koda Lake',130,2), P("Quincy's",140,2), F('HOA Fee',100),
  P('City on a Hill',150,3), C(T), P('High Mountain Pies',160,3), P('Manhattan Bar',180,3),
  X('dump','The Dump'), P('Tabor Opera House',200,4), P('National Mining Museum',220,4), C(S,'Rock Shop'), P('Leadville Railroad',230,4), W('Arkansas River'),
  P('Mt. Massive Golf Course',240,5), P("Hank's Hunting Grounds",250,5), P('The Valley',260,5), P('Mt. Princeton Hot Springs',270,5),
  X('gojail','Caught Speeding'), P('Mineral Belt Trail',280,6), P('Mt. Elbert',290,6), P('Mt. Massive',300,6), F('Leadville Taxes',150), W('Turquoise Lake'),
  P('Ski Cooper',340,7), P('Melanzana',360,7), P('Giddy Betsy',380,8), P('The Cabin',400,8)
];

// [wording, effect, value]
export const CARDS = {
  'Strike it Rich': [
    ['You won the lotto! Collect $50.','get',50], ['Bingo! You won a ham. Collect $50.','get',50], ['Chipmunking champion. Collect $100.','get',100],
    ['You picked up the poop on the porch. Collect $50.','get',50], ['You added another Ring camera. Collect $50.','get',50],
    ['Selected to perform at Boom Days! Collect $100.','get',100], ['Lucky day, free hot chocolate! Advance to City on a Hill and pay no rent.','treat','City on a Hill'],
    ['Spa day! Advance to Start and collect $200.','go','Start'], ['Melly appointment. Advance to Melanzana.','go','Melanzana'],
    ['Wake everyone up early. Advance to Ski Cooper.','go','Ski Cooper'], ['Enjoy the fireworks and the fire truck. Advance to The Cabin.','go','The Cabin'],
    ['A Safeway worker tries to steal your lottery ticket. You keep it: collect $25.','get',25], ['Get out of jail free.','free']
  ],
  '10th Mountain Cache': [
    ['Yelled at by the bingo lady. Pay $50.','pay',50], ['Fire inspection. Pay $35.','pay',35], ['You need a fire permit. Pay $25.','pay',25],
    ['Handy Andy fixes your leaky faucet. Pay $500.','pay',500], ['Caught on a Ring camera stealing fireworks. Give the player on your right $50.','right',50],
    ['Septic system required. Pay $100 for each place you own.','perPlace',100], ['Replace the septic! Pay $25 for each building you own.','perBuilding',25],
    ['The septic backed up. Pay $75.','pay',75], ['A tree fell on your car. Pay $100.','pay',100], ['Paint the deck right now. Lose a turn.','lose'],
    ['Hire a new snowplow guy. Lose a turn.','lose'], ['Out of supplies, so it’s a trip to Vail. Lose a turn.','lose'],
    ['Hospital visit and no doc. Lose a turn.','lose'], ['Caught setting off fireworks. Go to jail.','jail'],
    ['You made the paper for speeding. Go to jail.','jail'], ['Get out of jail free.','free']
  ]
};

export const TITLE = 'Leadville-opoly';
export const SUBTITLE = 'We ❤️ Leadville @ 10,200 ft';
