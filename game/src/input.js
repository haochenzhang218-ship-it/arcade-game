// Keyboard and pointer input. Arrows or WASD steer, holding Space or the mouse
// button fires the tractor beam, P pauses, M mutes, R restarts, Enter starts.
// The pointer steers the pod toward the cursor while the mouse is the last thing
// that moved; the keyboard takes over the moment a movement key is pressed.

export function createInput(canvas, toLogical) {
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    beam: false,
    pointerX: 0,
    pointerY: 0,
    pointerActive: false,
    pointerBeam: false,
    usingPointer: false,
    pressedStart: false,
    pressedRestart: false,
    pressedPause: false,
    pressedMute: false,
  };

  const moveKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'];

  function onKeyDown(event) {
    if (moveKeys.includes(event.code)) {
      input.usingPointer = false;
      event.preventDefault();
    }
    if (event.code === 'Space') event.preventDefault();
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = true;
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = true;
        break;
      case 'ArrowUp':
      case 'KeyW':
        input.up = true;
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.down = true;
        break;
      case 'Space':
        input.beam = true;
        break;
      case 'Enter':
        input.pressedStart = true;
        break;
      case 'KeyR':
        input.pressedRestart = true;
        break;
      case 'KeyP':
        input.pressedPause = true;
        break;
      case 'KeyM':
        input.pressedMute = true;
        break;
      default:
        break;
    }
  }

  function onKeyUp(event) {
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        input.left = false;
        break;
      case 'ArrowRight':
      case 'KeyD':
        input.right = false;
        break;
      case 'ArrowUp':
      case 'KeyW':
        input.up = false;
        break;
      case 'ArrowDown':
      case 'KeyS':
        input.down = false;
        break;
      case 'Space':
        input.beam = false;
        break;
      default:
        break;
    }
  }

  function onPointerMove(event) {
    const point = toLogical(event.clientX, event.clientY);
    input.pointerX = point.x;
    input.pointerY = point.y;
    input.pointerActive = true;
    input.usingPointer = true;
  }

  function onPointerDown(event) {
    const point = toLogical(event.clientX, event.clientY);
    input.pointerX = point.x;
    input.pointerY = point.y;
    input.pointerActive = true;
    input.usingPointer = true;
    input.pointerBeam = true;
    input.pressedStart = true;
    event.preventDefault();
  }

  function onPointerUp() {
    input.pointerBeam = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** The steering the pod should follow this step: -1..1 on each axis. */
  input.steer = function steer(podX, podY) {
    if (input.usingPointer && input.pointerActive) {
      const dx = input.pointerX - podX;
      const dy = input.pointerY - podY;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) return { x: 0, y: 0 };
      const strength = Math.min(1, dist / 90);
      return { x: (dx / dist) * strength, y: (dy / dist) * strength };
    }
    return {
      x: (input.right ? 1 : 0) - (input.left ? 1 : 0),
      y: (input.down ? 1 : 0) - (input.up ? 1 : 0),
    };
  };

  input.beamHeld = function beamHeld() {
    return input.beam || input.pointerBeam;
  };

  /** One-shot presses, consumed by whoever reads them. */
  input.takeStart = function takeStart() {
    const value = input.pressedStart;
    input.pressedStart = false;
    return value;
  };
  input.takeRestart = function takeRestart() {
    const value = input.pressedRestart;
    input.pressedRestart = false;
    return value;
  };
  input.takePause = function takePause() {
    const value = input.pressedPause;
    input.pressedPause = false;
    return value;
  };
  input.takeMute = function takeMute() {
    const value = input.pressedMute;
    input.pressedMute = false;
    return value;
  };

  return input;
}
