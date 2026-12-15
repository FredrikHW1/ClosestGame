// Text for the static info pages (how-to-play, fun-facts, about, privacy).
// tools/build-pages.mjs wraps these in the shared page layout.
// Plain HTML strings. Keep the tone friendly and plain, like the game.

export const SITE = 'https://cubeshooters.com';
/** Who to contact. Shown on the About and Privacy pages. */
export const CONTACT_EMAIL = '';
export const CONTACT_FALLBACK = 'https://github.com/FredrikHW1/ClosestGame/issues';
export const UPDATED = '13 December 2026';

export function contactHtml() {
  return CONTACT_EMAIL
    ? `email <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`
    : `leave a message on <a href="${CONTACT_FALLBACK}">the game's GitHub page</a>`;
}

export const howToPlay = (categoriesHtml) => `
<h1>How to play CLOSEST</h1>
<p class="lead">CLOSEST is a party game about numbers. Everyone gets the same question, everyone guesses a number, and the guesses furthest from the right answer cost a heart. Lose all your hearts and you're out. The last player still standing wins.</p>
<p>You don't need to be good at maths or know lots of facts. Most questions are things nobody knows exactly, like how far a flea can jump or how many hours a cat sleeps. The fun is in making a smart guess and seeing how far off everyone else was.</p>

<h2>Starting a game</h2>
<ol>
  <li>One person presses <strong>Host a room</strong> on the start page. Their browser becomes the game server, so keep that tab open until the game is over.</li>
  <li>The room gets a four-letter code, like <code>KTRB</code>. Read it out, or send the invite link.</li>
  <li>Everyone else opens <a href="/">cubeshooters.com</a> on their own phone, tablet or computer, types the code and presses <strong>Join</strong>.</li>
  <li>While you wait, pick a name, a character, a colour and a hat, or draw your own character.</li>
  <li>The host picks the settings and presses <strong>Start game</strong>.</li>
</ol>
<p>A game works with 2 to 40 players. There are no accounts and nothing to install or pay for.</p>

<h2>How a round works</h2>
<ol>
  <li><strong>A question appears.</strong> Every answer is a number: an amount, a size, a speed or a year.</li>
  <li><strong>Type your guess and lock it in</strong> before the timer runs out. You can write numbers the easy way: <code>2.5k</code>, <code>3 million</code>, <code>1,200</code> and <code>1 200</code> all work.</li>
  <li><strong>If time runs out, whatever you typed still counts.</strong> Only an empty box counts as no answer.</li>
  <li><strong>The reveal.</strong> Everyone's character drops onto a number line, then the real answer slams down. You see who was closest and who was way off, plus a short fact about the answer.</li>
</ol>

<h2>Who loses a heart?</h2>
<ul>
  <li>Each round, the worst guesses lose one heart. The host decides how many players that is: a fixed number (1 to 20) or a share of the players still in (5% to 90%).</li>
  <li><strong>Ties are fair.</strong> If you're tied with someone in the losing spot, you both lose a heart.</li>
  <li><strong>No answer costs a heart</strong>, every time.</li>
  <li><strong>Someone always survives.</strong> If every player would lose a heart in the same round, nobody does, and the round doesn't count.</li>
</ul>
<p>Some questions show the numbers on a <em>log scale</em>, where 10, 100 and 1,000 are equally far apart. That way a guess of 900 for an answer of 1,000 looks close, and a guess of a billion looks as silly as it is.</p>

<h2>Bonus hearts</h2>
<p>A guess within 1% of the answer is a <strong>bullseye</strong>. For year questions, that means guessing the exact year or one year off. Hit two bullseyes and you earn an extra heart, up to a maximum of 9. A small target next to your name shows how close you are to the next one. The host can switch bonus hearts off.</p>

<h2>Ghosts</h2>
<p>When you run out of hearts, you become a ghost. Ghosts can keep guessing for fun, but only they can see their own guesses, and those guesses don't affect anyone else. People who join after the game has started play as ghosts until the next game.</p>

<h2>Winning</h2>
<p>When only one player has hearts left, they win and get the top spot on the podium. Then come the awards:</p>
<ul>
  <li><strong>Sharpshooter</strong>: closest guess in the most rounds.</li>
  <li><strong>Bullseye</strong>: the most near-perfect guesses.</li>
  <li><strong>Speed Demon</strong>: the fastest average time to lock in.</li>
  <li><strong>Wildest Guess</strong>: the guess that was furthest from the truth, shown with the question it was for.</li>
</ul>
<p>The host can press <strong>Play again</strong> for an instant rematch with the same players.</p>

<h2>Settings</h2>
<table>
  <thead><tr><th>Setting</th><th>Options</th><th>What it does</th></tr></thead>
  <tbody>
    <tr><td>Hearts each</td><td>1 to 9</td><td>More hearts make a longer game.</td></tr>
    <tr><td>Lose a heart</td><td>1 to 20 players, or 5% to 90%</td><td>How many of the worst guesses lose a heart each round. The percentages work well for big groups.</td></tr>
    <tr><td>Seconds</td><td>5 to 120</td><td>Time to answer each question.</td></tr>
    <tr><td>Speed</td><td>fast, normal, slow</td><td>How long the screens between questions stay up.</td></tr>
    <tr><td>Categories</td><td>any mix</td><td>Which kinds of questions to play, including your own.</td></tr>
    <tr><td>Bonus heart</td><td>on, off</td><td>Two bullseyes earn an extra heart.</td></tr>
    <tr><td>Lock</td><td>on, off</td><td>Stops new players joining. Players who drop out can still get back in.</td></tr>
    <tr><td>Public</td><td>on, off</td><td>Lists your room on the start page so strangers can join.</td></tr>
  </tbody>
</table>
<p>The lobby shows roughly how many rounds a game will take with your settings.</p>

<h2>Question categories</h2>
${categoriesHtml}

<h2>Make your own categories</h2>
<p>On the start page, press <strong>Make your own categories</strong>. Give your category a name, then add questions. Each question needs a number as its answer, and it can have a unit and a fun fact. Teachers use this for questions about their own subject, and friends use it for questions about each other.</p>
<p>Your categories are saved in your browser. When you host, they show up in the lobby next to the built-in ones, and <strong>Only mine</strong> plays just yours. <strong>Copy share code</strong> gives you a code that someone else can paste into <strong>Import a code</strong> to get a copy.</p>

<h2>Draw your own character</h2>
<p>Under <strong>Your player</strong>, open the <strong>Draw</strong> tab. You get a 16 × 16 pixel editor with a pencil, eraser, fill bucket, mirror mode, undo and redo. Start from a blank board or from one of the ready-made characters. The first three colours follow your player colour, so you can recolour a drawing later. Everyone in the room sees your drawing.</p>

<h2>Daily 5</h2>
<p>Daily 5 is the single-player mode. Everyone in the world gets the same five questions each day, and new ones arrive at midnight UTC (1:00 in Norway in winter). You have 20 seconds per question and one try per day.</p>
<p>Each guess scores up to 100 points. An answer within 1% gets the full 100. Half or double the right answer is worth about 58 points, and ten times off is worth nothing. Your streak, average and best score are saved in your browser, and the <strong>Share</strong> button copies your result so you can compare with friends.</p>

<h2>Public rooms</h2>
<p>If the host makes a room public, it appears in the list on the start page, and anyone can join with one click. Public rooms show the host's name and character, how many players are in, and the game settings. Private rooms never show up in the list.</p>

<h2>Playing at school</h2>
<p>CLOSEST was made to work on school networks. If a network blocks the normal way browsers connect to each other, the game automatically sends the traffic through a secure relay instead. The <strong>network check</strong> link at the bottom of the start page tests your connection in a few seconds.</p>
<p>Tips for a class:</p>
<ul>
  <li>Host on the computer connected to the projector, so everyone can watch the reveals together.</li>
  <li>For a big class, use <strong>25%</strong> or <strong>50%</strong> under <em>Lose a heart</em>, so the game doesn't take forever.</li>
  <li>Turn on <strong>Lock</strong> once everyone is in, so nobody joins by accident.</li>
  <li>Ask students to use a nickname rather than their full name.</li>
</ul>

<h2>Questions and answers</h2>
<h3>Is CLOSEST free?</h3>
<p>Yes. There's nothing to buy, and you don't need an account.</p>
<h3>Does it work on phones?</h3>
<p>Yes. It works in any modern browser on phones, tablets and computers. Nothing needs to be installed.</p>
<h3>What happens if someone's connection drops?</h3>
<p>Their place is saved. The game tries to reconnect them for two minutes, and they can also just reload the page. If the host reloads, the game picks up where it left off.</p>
<h3>Can I see the answers somewhere?</h3>
<p>Not for the questions that are in the game, because that would spoil it. But our <a href="/fun-facts/">Fun facts</a> page has over 150 questions that have retired from the game, with their answers.</p>
<h3>Where do the questions come from?</h3>
<p>We write them ourselves, using rounded, widely published figures. Where sources disagree, the fact under the answer says so. If you think an answer is wrong, please <a href="/about/#contact">let us know</a>.</p>
`;

export const funFactsIntro = (count) => `
<h1>Fun facts</h1>
<p class="lead">From time to time, questions in CLOSEST are replaced by new ones that are more fun to guess. Here are ${count} questions that have retired from the game, with their answers and a fact about each one.</p>
<p>Since these questions no longer come up in the game, reading them won't spoil anything. Try guessing before you look at the answer, then <a href="/">play CLOSEST</a> with friends to test yourself on questions you haven't seen.</p>
`;

export const about = () => `
<h1>About CLOSEST</h1>
<p class="lead">CLOSEST is a free pixel-art party game for 2 to 40 players. A question appears, everyone guesses a number, and the worst guesses lose a heart. The last player standing wins.</p>

<h2>Who made it</h2>
<p>CLOSEST is made by Fredrik, an independent game maker in Norway. The questions, the pixel characters, the pixel font and the sound effects were all made for this game.</p>

<h2>What makes it different</h2>
<ul>
  <li><strong>Anyone can play.</strong> You don't need to know the answers, just make a good guess. A clever guess often beats knowing a fact.</li>
  <li><strong>No accounts, no downloads, no cost.</strong> Open the page, pick a name and play.</li>
  <li><strong>Big groups work.</strong> Up to 40 players can join one room, which makes it good for a whole class or a big party.</li>
  <li><strong>Make it your own.</strong> Draw your own character and write your own question categories.</li>
  <li><strong>A new challenge every day.</strong> The Daily 5 gives everyone the same five questions each day.</li>
</ul>

<h2>How it works</h2>
<p>There is no game server. When you host a room, your own browser runs the game, and the other players' browsers connect straight to yours. A free matchmaking service helps the browsers find each other. On networks that block direct connections, like many school networks, the game sends the traffic through a secure relay instead. Read more on the <a href="/how-to-play/">How to play</a> page.</p>

<h2>The questions</h2>
<p>Every question has a number as its answer, plus a short fact that explains it. We pick facts that are surprising, funny or easy to picture, and we use rounded, widely published figures. Where sources give a range, the fact says so. Some older questions have been retired and live on our <a href="/fun-facts/">Fun facts</a> page.</p>

<h2 id="contact">Contact</h2>
<p>Found a wrong answer, a bug, or have an idea for a question? See the <a href="/contact/">Contact</a> page.</p>
`;

export const privacy = () => `
<h1>Privacy policy</h1>
<p class="lead">This page explains what information CLOSEST at cubeshooters.com uses, where it goes, and what choices you have. Last updated: ${UPDATED}.</p>

<h2>The short version</h2>
<ul>
  <li>There are no accounts. We don't ask for your email, your real name or your age.</li>
  <li>Your settings, characters and scores are saved in your own browser, not on our servers.</li>
  <li>When you play with others, the game sends your nickname, character and guesses to the players in your room.</li>
  <li>The site shows ads from Google, which uses cookies. You can control this, as explained below.</li>
</ul>

<h2>What is saved in your browser</h2>
<p>CLOSEST uses your browser's local storage to remember things between visits:</p>
<ul>
  <li>your nickname, character, colour and hat</li>
  <li>characters you have drawn</li>
  <li>question categories you have made</li>
  <li>your Daily 5 progress, scores and streak</li>
  <li>whether sound is on or off</li>
</ul>
<p>While a game is running, the game also keeps a short-lived copy of the game in the browser tab, so you can reload the page without losing your place. All of this stays on your device. You can delete it at any time by clearing this site's data in your browser settings.</p>

<h2>Playing with other people</h2>
<p>When you host or join a room, the players' browsers connect directly to each other. To set up that connection:</p>
<ul>
  <li>A free public matchmaking service (PeerJS) passes connection details, including IP addresses, between the browsers. It doesn't receive the game itself.</li>
  <li>On networks that block direct connections, the game traffic goes through a relay run by Cloudflare. The relay passes the traffic along and doesn't store it.</li>
</ul>
<p>Inside a room, your nickname, character, guesses and scores are shared with the other players in that room. Please use a nickname rather than your full name.</p>
<p>If a host makes a room <strong>public</strong>, the room code, the host's nickname and character, the number of players and the game settings are listed on the start page for anyone to see. The listing is stored briefly on a Cloudflare server and is removed about a minute after the room closes or is made private.</p>

<h2>Advertising and cookies</h2>
<p>CLOSEST is free to play and is paid for by ads, which are provided by Google AdSense.</p>
<ul>
  <li>Third-party vendors, including Google, use cookies to serve ads based on a user's previous visits to this website or other websites.</li>
  <li>Google's use of advertising cookies enables it and its partners to serve ads to you based on your visit to this site and/or other sites on the Internet.</li>
  <li>You can opt out of personalised advertising by visiting <a href="https://adssettings.google.com">Google's Ads Settings</a>. You can also opt out of some third-party vendors' use of cookies for personalised advertising at <a href="https://www.aboutads.info/choices/">www.aboutads.info</a>.</li>
  <li>Visitors in Norway, the EU, the EEA, the UK and Switzerland are asked for consent before personalised ads are shown, and can change their choice at any time.</li>
</ul>
<p>To learn how Google uses information from sites that use its services, see <a href="https://policies.google.com/technologies/partner-sites">How Google uses information from sites or apps that use our services</a>.</p>

<h2>Children</h2>
<p>CLOSEST is made to be played by people of all ages, including at school. We don't ask for or knowingly collect personal information from children. Players are asked to choose a nickname, and nothing they type is stored on our servers.</p>

<h2>Changes to this policy</h2>
<p>If we change how CLOSEST handles information, we will update this page and the date at the top.</p>

<h2>Contact</h2>
<p>If you have questions about this policy, ${contactHtml()}.</p>
`;

/** The text block shown under the game on the start page (also in app.html). */
export const NAV_LINKS = [
  ['/how-to-play/', 'How to play'],
  ['/fun-facts/', 'Fun facts'],
  ['/about/', 'About'],
  ['/contact/', 'Contact'],
  ['/privacy/', 'Privacy'],
];

export const contact = () => `
<h1>Contact</h1>
<p class="lead">Questions, ideas or problems with CLOSEST? We'd like to hear from you. To get in touch, ${contactHtml()}.</p>

<h2>Good reasons to write</h2>
<ul>
  <li><strong>A wrong answer.</strong> Tell us which question it is and where you found a different number. We'll check it and fix it if needed.</li>
  <li><strong>A bug.</strong> Tell us what happened, what you expected, and which device and browser you used. A screenshot helps a lot.</li>
  <li><strong>A question idea.</strong> The best questions have a number as the answer, are fun to guess, and come with a surprising fact.</li>
  <li><strong>Playing at school.</strong> If the game doesn't connect on your school's network, run the <em>network check</em> at the bottom of the start page and tell us what it says.</li>
  <li><strong>Privacy.</strong> Questions about what information the game uses. See also our <a href="/privacy/">privacy policy</a>.</li>
</ul>

<h2>Before you write</h2>
<p>Many questions are answered on the <a href="/how-to-play/">How to play</a> page, including what happens when someone's connection drops and how to make your own question categories.</p>
`;

export const notFound = () => `
<h1>Page not found</h1>
<p class="lead">This page doesn't exist. Maybe the link was mistyped, or the page has moved.</p>
<p>If you were trying to join a game, ask the host for the room code and type it on the <a href="/">start page</a>.</p>
`;
