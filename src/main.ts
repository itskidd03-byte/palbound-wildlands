import './style.css';
import './expansions.css';
import { Game } from './game';

const game = new Game();
(window as unknown as { game: Game }).game = game;
