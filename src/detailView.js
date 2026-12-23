import { PLANET_BY_ID } from './planets.js';
import { MOON_BY_ID, MOONS_BY_PARENT } from './moons.js';
import { ASTEROIDS } from './asteroids.js';
import * as moonOrbitLines from './moonOrbitLines.js';
import { onModeChange } from './simMode.js';

export const STATE = Object.freeze({
  MAIN: 'MAIN',
  TRANSITION_IN: 'TRANSITION_IN',
  DETAIL: 'DETAIL',
  TRANSITION_OUT: 'TRANSITION_OUT',
});

// Záložní délka přechodu, když cameraFlyTo délku letu nevrátí (testy).
// Jinak ji určuje dráha přeletu (flightPath.js) — Země → Luna ~1 s,
// přes celou soustavu ~2–3 s.
const TRANSITION_DURATION = 0.8;

/**
 * Stav manager detailního pohledu. Tween (pohyb kamery) řeší main.js přes
 * `deps.cameraFlyTo(pos, target, duration, followId)` — followId = těleso, ke
 * kterému je cíl relativní (simulace běží i v detailu, těleso se hýbe; null =
 * návrat do MAIN na pevnou pozici); duration null = podle dráhy, funkce vrací
 * skutečnou délku letu. Tenhle modul drží jen state machine a časovač pro
 * přechody mezi stavy — ten běží přesně tak dlouho jako let.
 */
export function createDetailView(deps) {
  let _state = STATE.MAIN;
  let _focusId = null;
  let _timer = 0; // sekundy v aktuální transition state
  let _duration = TRANSITION_DURATION; // délka aktuálního přechodu
  let _returnPos = null;
  let _returnTarget = null;
  let _currentMoonLines = [];
  let _modeChangeUnsub = null;

  function getBodyData(id) {
    return (PLANET_BY_ID[id]) ||
           (MOON_BY_ID[id]) ||
           (ASTEROIDS.find(a => a.id === id));
  }

  function computeDetailCameraOffset(id) {
    const r = deps.getBodyRadius(id);
    const p = deps.getBodyPosition(id);
    // Real měřítko měsíců aktivní jen v Fyzikálním simMode (deps.isFyzikalni()).
    const fyz = deps.isFyzikalni ? deps.isFyzikalni() : false;
    const dist = deps.getCameraDistance
      ? deps.getCameraDistance(id, fyz)
      : r * 4.5;
    // Kamera ustupuje po z SMĚREM ke Slunci (origin), ne vždy po +z.
    // Slunce tak skončí za kamerou a nephotobombí detail view
    // (VISUAL-AUDIT I2). Bonus: se zapnutým lightingem je vidět denní strana.
    const zSign = p.z >= 0 ? -1 : 1;
    return {
      pos: { x: p.x, y: p.y + r * 0.6, z: p.z + zSign * dist },
      target: p,
    };
  }

  function fly(pos, target, followId = null) {
    const d = deps.cameraFlyTo(pos, target, null, followId);
    _duration = typeof d === 'number' && d > 0 ? d : TRANSITION_DURATION;
  }

  function startTransitionIn(id) {
    _focusId = id;
    _state = STATE.TRANSITION_IN;
    const cs = deps.getCameraState();
    if (_returnPos === null) {
      _returnPos = { ...cs.pos };
      _returnTarget = { ...cs.target };
    }
    const { pos, target } = computeDetailCameraOffset(id);
    _timer = 0;
    deps.fadeOthers(id, 0);
    fly(pos, target, id);
  }

  function showMoonLines() {
    const isPlanet = !!(deps.planetAnchors && deps.planetAnchors[_focusId] && PLANET_BY_ID[_focusId]);
    if (!isPlanet) return;
    _currentMoonLines = moonOrbitLines.showFor(
      _focusId,
      deps.planetAnchors,
      MOONS_BY_PARENT
    );
    _modeChangeUnsub = onModeChange(() => {
      moonOrbitLines.disposeAll(_currentMoonLines);
      _currentMoonLines = moonOrbitLines.showFor(
        _focusId,
        deps.planetAnchors,
        MOONS_BY_PARENT
      );
    });
  }

  function hideMoonLines() {
    moonOrbitLines.disposeAll(_currentMoonLines);
    _currentMoonLines = [];
    if (_modeChangeUnsub) {
      _modeChangeUnsub();
      _modeChangeUnsub = null;
    }
  }

  function enterDetailState() {
    _state = STATE.DETAIL;
    const body = getBodyData(_focusId);
    deps.showPanel(_focusId, body);
    const p = deps.getBodyPosition(_focusId);
    deps.enableOrbit(true, p);
    showMoonLines();
  }

  function startTransitionOut() {
    _state = STATE.TRANSITION_OUT;
    deps.hidePanel();
    _timer = 0;
    deps.fadeOthers(null, 1);
    // Let před enableOrbit(false): to přenastaví cíl pohledu na Slunce a let
    // by startoval odtud — první snímek by cukl pohledem ke Slunci.
    fly(_returnPos, _returnTarget);
    deps.enableOrbit(false, null);
    hideMoonLines();
  }

  function enterMainState() {
    _state = STATE.MAIN;
    _focusId = null;
    _returnPos = null;
    _returnTarget = null;
  }

  return {
    enter(id) {
      // Za odletu z tělesa jde kliknout i na něj samo (vrátit se k němu).
      if (id === _focusId && _state !== STATE.TRANSITION_OUT) return;
      if (_state === STATE.MAIN || _state === STATE.TRANSITION_OUT) {
        // TRANSITION_OUT: přeruš return tween a přejdi rovnou na nový cíl.
        // (cameraFlyTo přepíše _activeCameraTween v main.js)
        startTransitionIn(id);
        return;
      }
      // DETAIL nebo let k jinému tělesu → re-focus (bez průchodu MAIN).
      // Za letu se přesměruje z místa, kde kamera právě je (lety trvají
      // až ~4 s, kliknutí během nich dřív propadlo).
      hideMoonLines();
      _focusId = id;
      _state = STATE.TRANSITION_IN;
      _timer = 0;
      const { pos, target } = computeDetailCameraOffset(id);
      deps.hidePanel();
      deps.fadeOthers(id, 0);
      fly(pos, target, id); // před enableOrbit(false) — viz startTransitionOut
      deps.enableOrbit(false, null);
    },
    exit() {
      // I za příletu: Esc / křížek během letu dřív propadl.
      if (_state !== STATE.DETAIL && _state !== STATE.TRANSITION_IN) return;
      startTransitionOut();
    },
    /** Zavolá main.js po simMode change během detailu i příletu — re-fly s novým distance. */
    refreshCamera() {
      if (!_focusId || (_state !== STATE.DETAIL && _state !== STATE.TRANSITION_IN)) return;
      const { pos, target } = computeDetailCameraOffset(_focusId);
      if (_state === STATE.TRANSITION_IN) _timer = 0;
      fly(pos, target, _focusId);
    },
    /** Přepíše kam se kamera vrátí při exit (změna módu během detailu). */
    setReturnPose(pos, target) {
      if (_returnPos === null) return;
      _returnPos = { ...pos };
      _returnTarget = { ...target };
    },
    /** Znovu aplikuje dim ostatních těles (mesh dosedlý až během detailu). */
    refreshFade() {
      if (_state === STATE.DETAIL && _focusId) deps.fadeOthers(_focusId, 0);
    },
    tick(dt) {
      if (_state === STATE.TRANSITION_IN || _state === STATE.TRANSITION_OUT) {
        _timer += dt;
        if (_timer >= _duration) {
          if (_state === STATE.TRANSITION_IN) enterDetailState();
          else enterMainState();
        }
      }
    },
    state() { return _state; },
    focusId() { return _focusId; },
  };
}
