import "./style.css";
import { Game } from "./game/Game";

const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");
const uiRoot = document.querySelector<HTMLElement>("#ui-root");

if (!canvas || !uiRoot) {
  throw new Error("OrbitFling failed to find its canvas or UI root.");
}

const blockZoom = (event: Event) => {
  event.preventDefault();
};

document.addEventListener("gesturestart", blockZoom);
document.addEventListener("gesturechange", blockZoom);
document.addEventListener(
  "touchmove",
  (event) => {
    if (event.touches.length > 1) event.preventDefault();
  },
  { passive: false },
);

const game = new Game(canvas, uiRoot);
game.start();
