import {
  CreateStartUpPageContainer,
  ImageContainerProperty,
  ImageRawDataUpdate,
  RebuildPageContainer,
  TextContainerProperty,
  TextContainerUpgrade,
} from '@evenrealities/even_hub_sdk'
import { appendEventLog } from '../_shared/log'
import {
  DISPLAY_WIDTH, DISPLAY_HEIGHT,
  COLS, ROWS,
  PADDLE_WIDTH, PADDLE_ROW,
  BRICK_START_ROW, BRICK_ROWS,
} from './layout'
import { game, bridge } from './state'

// ---------------------------------------------------------------------------
// Unicode characters
// ---------------------------------------------------------------------------

const EMPTY = '\u3000'  // ideographic space (fullwidth, same width as CJK chars)
const BALL = '\u25CF'   // ● black circle
const PADDLE = '\u2501' // ━ heavy horizontal
const BRICK_CHARS = [
  '\u25A9', // ▩ row 0
  '\u25A6', // ▦ row 1
  '\u25A4', // ▤ row 2
  '\u25A5', // ▥ row 3
]

// ---------------------------------------------------------------------------
// Logo image
// ---------------------------------------------------------------------------

const LOGO_W = 200
const LOGO_H = 100
const LOGO_X = Math.floor((DISPLAY_WIDTH - LOGO_W) / 2)
const LOGO_Y = 70

let logoBytes: number[] | null = null
let gameoverBytes: number[] | null = null

async function loadImage(url: string, name: string): Promise<number[] | null> {
  try {
    const res = await fetch(url)
    const buf = await res.arrayBuffer()
    return Array.from(new Uint8Array(buf))
  } catch {
    appendEventLog(`Bricks: failed to load ${name}`)
    return null
  }
}

const logoUrl = new URL('./logo.png', import.meta.url).href
const gameoverUrl = new URL('./gameover.png', import.meta.url).href

async function loadImages(): Promise<void> {
  if (!logoBytes) logoBytes = await loadImage(logoUrl, 'logo.png')
  if (!gameoverBytes) gameoverBytes = await loadImage(gameoverUrl, 'gameover.png')
}

async function pushImage(bytes: number[] | null): Promise<void> {
  if (!bridge || !bytes) return
  await bridge.updateImageRawData(
    new ImageRawDataUpdate({
      containerID: 2,
      containerName: 'img',
      imageData: bytes,
    }),
  )
}

// ---------------------------------------------------------------------------
// Page layouts
// ---------------------------------------------------------------------------

let startupRendered = false
let pageSetUp = false

type PageMode = 'splash' | 'game' | 'gameover'
let currentPage: PageMode = 'splash'

function splashText(): string {
  return `Best: ${game.highScore} \u00B7 Tap to start \u00B7 Swipe to move`
}

function gameOverText(): string {
  const label = game.won ? 'You win!' : `Score: ${game.score}`
  return `${label} \u00B7 Best: ${game.highScore} \u00B7 Tap to play again`
}

function buildImagePage(text: string, textX: number): object {
  return {
    containerTotalNum: 3,
    textObject: [
      new TextContainerProperty({
        containerID: 1,
        containerName: 'evt',
        content: ' ',
        xPosition: 0,
        yPosition: 0,
        width: DISPLAY_WIDTH,
        height: DISPLAY_HEIGHT,
        isEventCapture: 1,
        paddingLength: 0,
      }),
      new TextContainerProperty({
        containerID: 3,
        containerName: 'info',
        content: text,
        xPosition: textX,
        yPosition: LOGO_Y + LOGO_H + 15,
        width: DISPLAY_WIDTH - textX,
        height: DISPLAY_HEIGHT - LOGO_Y - LOGO_H - 15,
        isEventCapture: 0,
        paddingLength: 0,
      }),
    ],
    imageObject: [
      new ImageContainerProperty({
        containerID: 2,
        containerName: 'img',
        xPosition: LOGO_X,
        yPosition: LOGO_Y,
        width: LOGO_W,
        height: LOGO_H,
      }),
    ],
  }
}

async function setupSplashPage(): Promise<void> {
  if (!bridge) return
  const config = buildImagePage(splashText(), 130)

  if (!startupRendered) {
    await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(config))
    startupRendered = true
  } else {
    await bridge.rebuildPageContainer(new RebuildPageContainer(config))
  }
  pageSetUp = true
  currentPage = 'splash'

  await pushImage(logoBytes)
}

async function setupGameOverPage(): Promise<void> {
  if (!bridge) return
  const config = buildImagePage(gameOverText(), 120)
  await bridge.rebuildPageContainer(new RebuildPageContainer(config))
  pageSetUp = true
  currentPage = 'gameover'

  await pushImage(gameoverBytes)
}

function scoreText(): string {
  return `Score: ${game.score}  \u00B7  Best: ${game.highScore}  \u00B7  \u2665${game.lives}`
}

async function setupGamePage(initialContent: string): Promise<void> {
  if (!bridge) return
  const config = {
    containerTotalNum: 3,
    textObject: [
      new TextContainerProperty({
        containerID: 1,
        containerName: 'evt',
        content: ' ',
        xPosition: 0,
        yPosition: 0,
        width: DISPLAY_WIDTH,
        height: DISPLAY_HEIGHT,
        isEventCapture: 1,
        paddingLength: 0,
      }),
      new TextContainerProperty({
        containerID: 2,
        containerName: 'screen',
        content: initialContent,
        xPosition: 0,
        yPosition: 0,
        width: DISPLAY_WIDTH,
        height: DISPLAY_HEIGHT,
        isEventCapture: 0,
        paddingLength: 0,
        borderWidth: 1,
        borderColor: 10,
        borderRadius: 4,
      }),
      new TextContainerProperty({
        containerID: 3,
        containerName: 'score',
        content: scoreText(),
        xPosition: 8,
        yPosition: 0,
        width: DISPLAY_WIDTH - 8,
        height: 32,
        isEventCapture: 0,
        paddingLength: 0,
      }),
    ],
  }

  await bridge.rebuildPageContainer(new RebuildPageContainer(config))
  pageSetUp = true
  currentPage = 'game'
}

// ---------------------------------------------------------------------------
// Text rendering
// ---------------------------------------------------------------------------

function renderGrid(): string {
  const ballCol = Math.round(game.ballX)
  const ballRow = Math.round(game.ballY)

  let text = ''
  for (let r = 0; r < ROWS; r++) {
    let row = ''
    for (let c = 0; c < COLS; c++) {
      // Ball has highest priority
      if (c === ballCol && r === ballRow && !game.ballAttached) {
        row += BALL
      } else if (
        r >= BRICK_START_ROW &&
        r < BRICK_START_ROW + BRICK_ROWS &&
        game.bricks[r - BRICK_START_ROW][c]
      ) {
        row += BRICK_CHARS[r - BRICK_START_ROW]
      } else if (r === PADDLE_ROW && c >= game.paddleX && c < game.paddleX + PADDLE_WIDTH) {
        row += PADDLE
      } else if (r === ballRow && c === ballCol && game.ballAttached) {
        row += BALL
      } else {
        row += EMPTY
      }
    }
    text += (r < ROWS - 1) ? row + '\n' : row
  }
  return text
}

// ---------------------------------------------------------------------------
// Frame push
// ---------------------------------------------------------------------------

let pushInFlight = false

export async function pushFrame(): Promise<void> {
  if (!bridge || !pageSetUp) return
  if (pushInFlight) return
  pushInFlight = true
  try {
    // Transition from splash/gameover to game page
    if (currentPage !== 'game' && game.running) {
      const text = renderGrid()
      await setupGamePage(text)
      return
    }

    // Transition from game to game over page
    if (currentPage === 'game' && game.over) {
      await setupGameOverPage()
      return
    }

    // On splash/gameover page, update the info text
    if (currentPage === 'splash' || currentPage === 'gameover') {
      const text = currentPage === 'splash' ? splashText() : gameOverText()
      await bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 3,
          containerName: 'info',
          contentOffset: 0,
          contentLength: 2000,
          content: text,
        }),
      )
      return
    }

    // Game page – update grid and score
    await Promise.all([
      bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 2,
          containerName: 'screen',
          contentOffset: 0,
          contentLength: 2000,
          content: renderGrid(),
        }),
      ),
      bridge.textContainerUpgrade(
        new TextContainerUpgrade({
          containerID: 3,
          containerName: 'score',
          contentOffset: 0,
          contentLength: 200,
          content: scoreText(),
        }),
      ),
    ])
  } finally {
    pushInFlight = false
  }
}

export async function showSplash(): Promise<void> {
  await setupSplashPage()
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function initDisplay(): Promise<void> {
  await loadImages()
  await setupSplashPage()
  appendEventLog('Bricks: display initialized')
}
