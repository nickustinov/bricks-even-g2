import type { EvenAppBridge } from '@evenrealities/even_hub_sdk'
import {
  COLS, PADDLE_WIDTH, PADDLE_ROW,
  BRICK_ROWS, BALL_SPEED_INIT, LIVES,
} from './layout'

export type GameState = {
  paddleX: number
  ballX: number
  ballY: number
  ballDx: number
  ballDy: number
  ballSpeed: number
  ballAttached: boolean
  bricks: boolean[][]
  score: number
  bricksDestroyed: number
  lives: number
  running: boolean
  over: boolean
  won: boolean
  quit: boolean
  highScore: number
}

export function createBricks(): boolean[][] {
  const bricks: boolean[][] = []
  for (let r = 0; r < BRICK_ROWS; r++) {
    bricks.push(new Array<boolean>(COLS).fill(true))
  }
  return bricks
}

export function attachBall(): void {
  game.ballAttached = true
  game.ballX = game.paddleX + Math.floor(PADDLE_WIDTH / 2)
  game.ballY = PADDLE_ROW - 1
  game.ballDx = 0
  game.ballDy = 0
  game.ballSpeed = BALL_SPEED_INIT
}

export function resetGame(): void {
  game.paddleX = Math.floor((COLS - PADDLE_WIDTH) / 2)
  game.bricks = createBricks()
  game.score = 0
  game.bricksDestroyed = 0
  game.lives = LIVES
  game.running = true
  game.over = false
  game.won = false
  game.quit = false
  attachBall()
}

export const game: GameState = {
  paddleX: Math.floor((COLS - PADDLE_WIDTH) / 2),
  ballX: 0,
  ballY: 0,
  ballDx: 0,
  ballDy: 0,
  ballSpeed: BALL_SPEED_INIT,
  ballAttached: true,
  bricks: createBricks(),
  score: 0,
  bricksDestroyed: 0,
  lives: LIVES,
  running: false,
  over: false,
  won: false,
  quit: false,
  highScore: 0,
}

const HIGH_SCORE_KEY = 'bricks_high_score'

export async function loadHighScore(): Promise<void> {
  if (!bridge) return
  const value = await bridge.getLocalStorage(HIGH_SCORE_KEY)
  if (value) {
    const parsed = parseInt(value, 10)
    if (!isNaN(parsed)) game.highScore = parsed
  }
}

export function updateHighScore(): void {
  if (game.score > game.highScore) {
    game.highScore = game.score
    if (bridge) {
      void bridge.setLocalStorage(HIGH_SCORE_KEY, String(game.highScore))
    }
  }
}

export let bridge: EvenAppBridge | null = null

export function setBridge(b: EvenAppBridge): void {
  bridge = b
}
