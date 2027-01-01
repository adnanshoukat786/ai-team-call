// What the demo team says. Everything here is invented. `npm run demo:voices` records it.
const M = 'af_heart', O = 'bm_george', J = 'bf_emma', P = 'am_puck';
export const LINES = {
  hello: [M, "Hi! I'm Mia. We're a small team, and you can talk to all of us. Try one of the questions below."],
  again: [M, "Welcome back! What can we do for you?"],
  morning1: [M, 'Good morning! Two customers are waiting for a reply. Fernhill Café is the urgent one.'],
  morning2: [O, 'Morning. Two invoices are late, seven hundred and thirty euros together.'],
  morning3: [J, "Hello! Your day is light. One call at eleven, and the offer for Nordlicht Studio."],
  morning4: [P, 'The website is fine. All pages load, and I found one broken link on the contact page.'],
  wait: [M, "Two people. Dana from Fernhill Café asks when the order arrives, and Nordlicht Studio wants a copy of its invoice. Shall I answer Dana first?"],
  send: [M, "I'm on it. You will see the message before it goes out."],
  look: [M, 'Can you have a look at the screen? I need your okay for this one.'],
  sent: [M, 'Done, Dana has your answer.'],
  kept: [M, 'Okay, I did not send it. Tell me what you would like to change.'],
  late: [O, 'Two are late. Nordlicht Studio, four hundred and eighty euros, twelve days. And Fernhill Café, two hundred and fifty euros, three days. I would remind Nordlicht first.'],
  day: [J, 'Three things matter today. Answer Dana, call Nordlicht Studio at eleven, and finish the offer. Everything else can wait until Monday.'],
  check: [P, 'Sure. I check the website every morning at seven and only tell you when something is wrong. It is on the list now.'],
  who: [M, "I look after customers, Otto after the money, June plans your day, and Pax watches the website. In the team settings you can change all of us, or create someone new."],
  how: [J, 'We run on your own computer, with your own Claude Code. You say what you need, we do the work, and before we send, delete or pay anything, you decide.'],
  not_af_heart: [M, 'Here in the demo I only know a few answers. On your computer, I can really help with that.'],
  not_bm_george: [O, 'Here in the demo I only know a few answers. On your computer, I can really help with that.'],
  not_bf_emma: [J, 'Here in the demo I only know a few answers. On your computer, I can really help with that.'],
  not_am_puck: [P, 'Here in the demo I only know a few answers. On your computer, I can really help with that.'],
  task_af_heart: [M, 'Got it. In the demo I only pretend, but on your computer this runs for real.'],
  task_bm_george: [O, 'Got it. In the demo I only pretend, but on your computer this runs for real.'],
  task_bf_emma: [J, 'Got it. In the demo I only pretend, but on your computer this runs for real.'],
  task_am_puck: [P, 'Got it. In the demo I only pretend, but on your computer this runs for real.'],
};
/** One sentence in every voice, for the voice menu and for teammates you create. */
export const SAMPLE = "Hi! I'm your new teammate. Nice to work with you.";
