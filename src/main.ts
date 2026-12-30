import './style.css';
import './expansions.css';
import './paldex.css';
import { Game } from './game';
import { initPortraitStore } from './portrait-store';

// Start loading saved Paldex portraits from IndexedDB before the first save is opened.
void initPortraitStore();
const game = new Game();
(window as unknown as { game: Game }).game = game;
