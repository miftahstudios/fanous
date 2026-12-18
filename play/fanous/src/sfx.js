/** Maps game events to the shared WebAudio synth. */

export function createFanousSfx(audio) {
  let dateRun = 0;

  return {
    reset() {
      dateRun = 0;
    },
    handle(ev) {
      switch (ev.type) {
        case 'date':
          audio.date(dateRun);
          dateRun = (dateRun + 1) % 8;
          break;
        case 'flare':
          dateRun = 0;
          audio.flare();
          break;
        case 'turnback':
          audio.turnback();
          break;
        case 'dim':
          dateRun = 0;
          audio.dim();
          break;
        case 'bonus-appear':
        case 'bonus':
          audio.bonus();
          break;
        case 'clear':
          audio.clear();
          break;
        case 'gameover':
          audio.gameover();
          break;
        case 'extra':
          audio.extra();
          break;
        case 'night':
          dateRun = 0;
          break;
        default:
          break;
      }
    },
  };
}
