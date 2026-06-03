// ============================================================
// Week 2 Example 2: Platformer with Platforms Array
// ============================================================

// ------------------------------------------------------------
// PLATFORMS ARRAY
// Each platform is an object with x, y, width, and height.
// x and y are the TOP-LEFT corner (same as rect()).
//
// Storing platforms in an array means:
//   - We can loop through all of them with one for loop
//   - Adding a new platform = adding one line of data
//   - Later we can load this data from a JSON file instead
// ------------------------------------------------------------


let platforms = [
  // { x, y, w, h }
  { x: 0,   y: 410, w: 800, h: 40 }, // ground (full width floor)
  { x: 80,  y: 310, w: 120, h: 16 }, // left low platform
  { x: 280, y: 240, w: 140, h: 16 }, // centre platform
  { x: 500, y: 170, w: 120, h: 16, bounce: true }, // Bounce Platform
  { x: 160, y: 150, w: 100, h: 16 }, // left high platform
  { x: 360, y: 320, w: 110, h: 16 }, // centre low platform
  { x: 620, y: 290, w: 130, h: 16 }, // far right platform
];

// ------------------------------------------------------------
// PLAYER OBJECT — same structure as Example 1
// w and h are added here for use in collision detection.
// ------------------------------------------------------------
let player = {
  x: 100,
  y: 100,

  vx: 0, // horizontal velocity
  vy: 0, // vertical velocity

  r: 20, // visual radius for blob drawing and collision

  // Movement tuning — change these to adjust how the game feels
  speed: 0.55,    // horizontal acceleration per frame
  maxSpeed: 4.5,  // maximum horizontal speed
  jumpForce: -12, // upward velocity applied when jumping (negative = upward)
  friction: 0.78, // horizontal slowdown when no key is pressed (0–1, lower = more friction)

  onGround: false, // tracks whether the player is standing on something
};

// ------------------------------------------------------------
// PHYSICS CONSTANTS
// Defined outside the player object so they can be shared
// across multiple objects (e.g. enemies)
// ------------------------------------------------------------
const GRAVITY = 0.6; // downward force added to vy every frame

// Blob animation time — increases each frame to animate the wobble
let blobT = 0;
let playerImg;
let bgImg;
let goal = {
  x: 720,
  y: 110,
  w: 30,
  h: 50
};

let gameWon = false;
let gameLost = false;
let worldSpeed = 2;
let totalStrawberries = 5;
let strawberries = [];

let strawberryCount = 0;

// Platform colour stored as an array so it can be reused easily
const PLATFORM_COLOR = [255, 160, 50]; // warm orange

// ============================================================
// setup()
// Runs once at the very start of the sketch.
// Sets up the canvas and positions the player on the ground.
// ============================================================
function preload() {
  bgImg = loadImage("assets/images/background.png");
playerImg = loadImage("assets/images/celeste.png");
}
function setup() {
  createCanvas(800, 450);
  generateRandomPlatforms();
generateRandomStrawberries();

  // Place player on top of the ground platform (index 0 in the array)
  player.y = platforms[0].y - player.r;
}

// ============================================================
// draw()
// Runs repeatedly in a loop after setup() finishes.
// Each frame we clear the background, handle input,
// apply physics, resolve collisions, and draw everything.
// ============================================================
function draw() {
  image(bgImg, 0, 0, width, height); //replace background

if (!gameWon && !gameLost) {
  handleInput();
  applyPhysics();
  resolvePlatformCollisions();
  moveWorld();
}
checkLose();

  drawPlatforms();
  drawPlayer();
  drawHUD();
  drawGoal();
checkGoal();
drawStrawberries();
collectStrawberries();

  image(playerImg, player.x - 24, player.y - 32, 48, 48);

  blobT += 0.015; // advance blob wobble animation each frame
}

// ------------------------------------------------------------
// handleInput()
// Checks which keys are held down this frame and updates
// the player's velocity accordingly.
// keyIsDown() returns true as long as the key is held —
// unlike keyPressed(), which only fires once per press.
// We check both arrow keys and WASD so either works.
// ------------------------------------------------------------
function handleInput() {
  // --- Horizontal movement ---
  if (keyIsDown(LEFT_ARROW) || keyIsDown(65)) { // LEFT or A
    player.vx -= player.speed;
  }
  if (keyIsDown(RIGHT_ARROW) || keyIsDown(68)) { // RIGHT or D
    player.vx += player.speed;
  }

  // --- Clamp horizontal speed ---
  // constrain(value, min, max) keeps a value within a range.
  // Without this, holding a key forever would accelerate infinitely.
  player.vx = constrain(player.vx, -player.maxSpeed, player.maxSpeed);

  // --- Apply friction when no horizontal key is pressed ---
  // Multiplying by a value less than 1 gradually slows the player down.
  if (
    !keyIsDown(LEFT_ARROW) &&
    !keyIsDown(65) &&
    !keyIsDown(RIGHT_ARROW) &&
    !keyIsDown(68)
  ) {
    player.vx *= player.friction;
  }

  // --- Jump ---
  // The player can only jump when standing on the ground (onGround = true).
  // This prevents jumping again mid-air.
  if ((keyIsDown(UP_ARROW) || keyIsDown(87)) && player.onGround) { // UP or W
    player.vy = player.jumpForce;
    player.onGround = false;
  }
}

// ------------------------------------------------------------
// applyPhysics()
// Each frame we:
//   1. Add gravity to vertical velocity (vy)
//   2. Move the player by its velocity (vx, vy)
//   3. Reset onGround so collision can set it again
//   4. Handle falling off the bottom of the canvas
// ------------------------------------------------------------
function applyPhysics() {
  // 1. Apply gravity — pulls the player down every frame
  player.vy += GRAVITY;

  // 2. Move player by its current velocity
  player.x += player.vx;
  player.y += player.vy;

  // 3. Keep player inside canvas horizontally
  player.x = constrain(player.x, player.r, width - player.r);

  // 4. If player falls below the canvas, reset to start position
if (player.y > height + 100) {
  gameLost = true;
}

  // Assume in the air until collision check says otherwise
  player.onGround = false;
}

// ------------------------------------------------------------
// resolvePlatformCollisions()
// Loops through every platform and checks if the player
// is landing on top of it.
//
// The collision check asks three questions:
//   1. Is the player horizontally overlapping the platform?
//   2. Is the player falling downward (vy >= 0)?
//   3. Is the player's bottom at or below the platform top?
//
// If all three are true, we snap the player to sit on top.
// This top-only check means the player can jump through
// platforms from below, which is a common platformer pattern.
// ------------------------------------------------------------
function resolvePlatformCollisions() {
  for (let i = 0; i < platforms.length; i++) {
    let p = platforms[i];

    // Player's bounding box edges
    let playerLeft   = player.x - player.r;
    let playerRight  = player.x + player.r;
    let playerBottom = player.y + player.r;

    // Platform edges
    let platLeft  = p.x;
    let platRight = p.x + p.w;
    let platTop   = p.y;

    // 1. Check horizontal overlap
    let overlapsHorizontally = playerRight > platLeft && playerLeft < platRight;

    // 2 & 3. Check if landing on top (falling down onto the platform surface)
    // The small tolerance (+ 20) prevents the player clipping through
    // fast-moving platforms or getting stuck on edges.
    let landingOnTop =
      player.vy >= 0 &&
      playerBottom >= platTop &&
      playerBottom <= platTop + 20;

    if (overlapsHorizontally && landingOnTop) {
      player.y = platTop - player.r; // snap to platform surface
      if (p.bounce) {
  player.vy = -20;
} else {
  player.vy = 0;
  player.onGround = true;
}       
    }
  }
}

// ------------------------------------------------------------
// drawPlatforms()
// Loops through the platforms array and draws each one.
// This is the same loop pattern used to draw any collection
// of objects — enemies, coins, tiles, etc.dwd
// ------------------------------------------------------------
function drawPlatforms() {
  fill(PLATFORM_COLOR[0], PLATFORM_COLOR[1], PLATFORM_COLOR[2]);
  noStroke();

  for (let i = 0; i < platforms.length; i++) {
    let p = platforms[i];
    if (p.bounce) {
  fill(255, 255, 100);
} else {
  fill(PLATFORM_COLOR[0], PLATFORM_COLOR[1], PLATFORM_COLOR[2]);
}
    rect(p.x, p.y, p.w, p.h, 6); // rounded corners
  }
}

// ------------------------------------------------------------
// drawPlayer()
// The blob is drawn as a polygon using noise() to offset
// each vertex slightly, creating an organic wobble effect.
// push() and pop() save and restore drawing settings so
// styles set here don't affect other drawing functions.
// ------------------------------------------------------------
function drawPlayer() {
  push(); // save current drawing settings

  fill(0, 200, 180); // teal
  noStroke();

  beginShape();
  let numPoints = 48; // more points = smoother shape
  for (let i = 0; i < numPoints; i++) {
    let angle = (TWO_PI / numPoints) * i;

    // noise() returns a smooth random value between 0 and 1.
    // We use it to push each vertex in or out slightly.
    let noiseVal = noise(cos(angle) * 0.8 + blobT, sin(angle) * 0.8 + blobT);

    // map() converts noise (0–1) to a radius offset (-7 to +7 pixels)
    let r = player.r + map(noiseVal, 0, 1, -7, 7);

    // Convert polar coordinates (angle, radius) to x/y
    vertex(player.x + cos(angle) * r, player.y + sin(angle) * r);
  }
  endShape(CLOSE);

  // Draw two simple eyes
  fill(10);
  ellipse(player.x - 7, player.y - 5, 7, 7);
  ellipse(player.x + 7, player.y - 5, 7, 7);

  pop(); // restore drawing settings
}

// ------------------------------------------------------------
// drawHUD()
// HUD = Heads Up Display.
// Shows controls on screen so the player always knows
// how to interact without needing external instructions.
// ------------------------------------------------------------
function drawGoal() {

  // flag pole
  stroke(220);
  strokeWeight(4);

  line(goal.x, goal.y, goal.x, goal.y - goal.h);

  // flag
  noStroke();
  fill(255, 80, 80);

  triangle(
    goal.x,
    goal.y - goal.h,

    goal.x + goal.w,
    goal.y - goal.h + 10,

    goal.x,
    goal.y - goal.h + 20
  );
}
function checkGoal() {
  let d = dist(player.x, player.y, goal.x, goal.y - 20);

  if (d < 35) {
    gameWon = true;
  }

  if (gameWon) {
    fill(255);
    textAlign(CENTER);
    textSize(28);

    if (strawberryCount >= 4) {
      text("Perfect Summit! You collected many strawberries!", width / 2, height / 2);
    } else if (strawberryCount >= 2) {
      text("Good Climb! You reached the summit.", width / 2, height / 2);
    } else {
      text("You reached the summit, but missed many strawberries.", width / 2, height / 2);
    }

    textSize(16);
    text("Press R to restart", width / 2, height / 2 + 40);
  }
}
function drawStrawberries() {

  for (let i = 0; i < strawberries.length; i++) {

    let s = strawberries[i];

    if (!s.collected) {

      fill(255, 50, 80);

      ellipse(s.x, s.y, 18, 18);

      fill(0, 200, 0);

      rect(s.x - 2, s.y - 12, 4, 8);

    }
  }
}
function collectStrawberries() {

  for (let i = 0; i < strawberries.length; i++) {

    let s = strawberries[i];

    let d = dist(player.x, player.y, s.x, s.y);

    if (d < 25 && !s.collected) {

      s.collected = true;

      strawberryCount++;

    }
  }
}
function generateRandomPlatforms() {
  platforms = [
    { x: 0, y: 410, w: 800, h: 40 }
  ];

  for (let i = 1; i < 12; i++) {
    platforms.push({
      x: i * 170,
      y: random(160, 360),
      w: random(90, 150),
      h: 16,
      bounce: random() < 0.25
    });
  }

  goal.x = platforms[platforms.length - 1].x + 80;
  goal.y = platforms[platforms.length - 1].y;
}
function generateRandomStrawberries() {
  strawberries = [];
  strawberryCount = 0;

  for (let i = 0; i < totalStrawberries; i++) {
    let p = random(platforms.slice(1));

    strawberries.push({
      x: p.x + p.w / 2,
      y: p.y - 30,
      collected: false
    });
  }
}
function moveWorld() {
  for (let i = 0; i < platforms.length; i++) {
    platforms[i].x -= worldSpeed;
  }

  for (let i = 0; i < strawberries.length; i++) {
    strawberries[i].x -= worldSpeed;
  }

  goal.x -= worldSpeed;
}
function checkLose() {
  if (player.y > height + 50) {
    gameLost = true;
  }

  if (gameLost) {
    fill(255);
    textAlign(CENTER);
    textSize(34);
    text("You fell from the mountain!", width / 2, height / 2);
    textSize(16);
text("Press R to restart", width / 2, height / 2 + 40);
  }
}
function drawHUD() {
  fill(180);
  noStroke();
  textSize(13);
  textAlign(LEFT);
  text("Move: Arrow Keys or WASD   Jump: W or Up Arrow", 16, 24);
  text("Strawberries: " + strawberryCount, 16, 45);
}
function keyPressed() {
  if (key === "r" || key === "R") {
    restartGame();
  }
}

function restartGame() {
  gameWon = false;
  gameLost = false;

  player.x = 100;
  player.y = 100;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;

  generateRandomPlatforms();
  generateRandomStrawberries();

  player.y = platforms[0].y - player.r;
}