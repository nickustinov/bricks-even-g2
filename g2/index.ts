import { createBricksActions } from './main'
import type { AppModule } from '../_shared/app-types'

export const app: AppModule = {
  id: 'bricks',
  name: 'Bricks',
  pageTitle: 'Bricks',
  autoConnect: true,
  initialStatus: 'Bricks ready',
  createActions: createBricksActions,
}

export default app
