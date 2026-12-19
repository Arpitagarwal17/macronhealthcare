// The worker and the local fallback use the same motion, in milliseconds.
// A short overlap keeps a pack turning while the platform starts and stops.
const FULL = 360;
const SLIDE = 1370;
const BLEND = 320;
const RATE = FULL / (7200 + BLEND);
const EXIT = FULL - RATE * BLEND / 2;
const cycle = (v:number) => (v % 3 + 3) % 3;
const clamp = (x:number) => Math.max(0, Math.min(1, x));
const wrap = (v:number) => ((v % 360) + 540) % 360 - 180;
const nearest = (turn:number, which:number) => which + 3 * Math.round((turn - which) / 3);

// Integral of smoothstep. Velocity joins the constant spin without a kink.
function entry(ms:number) {
  const x = clamp(ms / BLEND);
  return RATE * BLEND * x*x*x * (1 - x/2);
}
function exit(ms:number) {
  return RATE * Math.min(ms, BLEND) - entry(ms);
}

export type Playback = {active:boolean;run:boolean;reduce:boolean};
export type StageSize = {width:number;height:number;ratio:number};
export type MotionEvent =
  | {type:"playback"; value:Playback}
  | {type:"resize"; value:StageSize}
  | {type:"step"; by:number}
  | {type:"hover"; which:number}
  | {type:"hold"; which:number; touch:boolean}
  | {type:"drag"; dx:number; width:number}
  | {type:"release"; tap:boolean; swipe:number};
export type Pose = {turn:number; target:number; spins:number[]; degrees:number};
export type StageFrame = {boxes:number[][]; pose:Pose};
export type StageArt = {
  draw:(turn:number, spins:number[])=>number[][];
  dispose:()=>void;
};
export type Driver = {send:(event:MotionEvent)=>void; dispose:()=>void};
export function initialPose():Pose {
  return {turn:1,target:1,spins:[0,0,0],degrees:0};
}

export function motion(initial:Pose, playback:Playback) {
  const pose = {...initial, spins:[...initial.spins]};
  let control = playback;
  let hover = -1;
  let grip: {which:number;touch:boolean;dragged:boolean;turn:number;angle:number}|null = null;
  let from = pose.turn, elapsed = 0, duration = 690, automatic = false;
  const hold = [0,0,0];
  const choose = (n:number, auto=false) => {
    from = pose.turn;
    elapsed = 0;
    duration = auto ? SLIDE : 420 + 535 * Math.min(1.3, Math.abs(n-from));
    automatic = auto;
    if (n !== pose.target) pose.degrees = 0;
    pose.target = n;
    if (control.reduce) pose.turn = n;
    hold.fill(0);
    hover = -1;
  };
  function input(event:MotionEvent) {
    switch (event.type) {
      case "playback":
        control = event.value;
        if (!control.active) {
          if (grip) choose(pose.target);
          grip = null;
          hover = -1;
        }
        if (control.reduce) { pose.turn = pose.target; automatic = false; }
        break;
      case "step":
        grip = null;
        choose(pose.target + event.by);
        break;
      case "hover": hover = event.which; break;
      case "hold":
        hover = -1;
        grip = {which:event.which, touch:event.touch, dragged:false, turn:pose.turn, angle:pose.spins[event.which] || 0};
        break;
      case "drag": {
        if (!grip) break;
        const {which} = grip;
        if (!grip.dragged && which >= 0) grip.angle = pose.spins[which];
        grip.dragged = true;
        if (which >= 0) pose.spins[which] = grip.angle + event.dx * FULL / Math.max(210,event.width*.41);
        else pose.turn = grip.turn + Math.max(-1,Math.min(1,-event.dx/(event.width*.39)));
        break;
      }
      case "release": {
        if (!grip) break;
        const {which,dragged,turn} = grip;
        grip = null;
        hover = -1;
        if (which === cycle(pose.target) && dragged) pose.degrees = 0;
        if (which >= 0 && event.tap) choose(nearest(turn,which));
        else if (which < 0 && event.swipe) choose(Math.round(turn)-event.swipe);
        else {
          if (pose.turn !== pose.target && dragged) choose(pose.target);
          if (which >= 0) hold[which] = 2100;
        }
        break;
      }
    }
  }
  function advance(dt:number) {
    const play = control.run && !control.reduce;
    let again = false;
    let slideTime = dt;
    if (!grip && play && pose.turn === pose.target) {
      const step = Math.max(0, Math.min(dt * RATE, EXIT - pose.degrees));
      pose.spins[cycle(pose.target)] += step;
      pose.degrees += step;
      if (pose.degrees >= EXIT) {
        choose(pose.target + 1, true);
        slideTime = Math.max(0, dt - step/RATE);
      }
      again = true;
    }
    const center = cycle(pose.target);
    const leaving = automatic && pose.turn !== pose.target ? cycle(pose.target - 1) : -1;
    if (!grip && pose.turn !== pose.target && (!automatic || play)) {
      const before = elapsed;
      elapsed = Math.min(duration, elapsed + slideTime);
      const t = elapsed / duration;
      pose.turn = t === 1 ? pose.target : from + (pose.target-from) * (.5-.5*Math.cos(Math.PI*t));
      if (leaving >= 0) {
        pose.spins[leaving] += exit(elapsed) - exit(before);
        const gain = entry(elapsed - duration + BLEND) - entry(before - duration + BLEND);
        pose.spins[center] += gain;
        pose.degrees += gain;
        if (t === 1) {
          const extra = Math.max(0,slideTime-(elapsed-before))*RATE;
          pose.spins[center] += extra;
          pose.degrees += extra;
        }
      }
      if (t === 1) automatic = false;
      again = t < 1 || play;
    }
    const preview = grip ? (grip.touch && !grip.dragged ? grip.which : -1) : hover;
    for (let i = 0; i < 3; i++) {
      hold[i] = Math.max(0,hold[i]-dt);
      if (i === center || (i === leaving && elapsed < BLEND)) continue;
      if (play && i === preview) {
        pose.spins[i] += dt * RATE;
        again = true;
      } else if (grip?.which !== i && (play || !automatic)) {
        const diff = wrap(-pose.spins[i]);
        if (Math.abs(diff) < .025) continue;
        if (!hold[i]) {
          const step = Math.min(Math.abs(diff)*(1-Math.exp(-dt*.009)),dt*.24);
          pose.spins[i] += control.reduce ? diff : Math.sign(diff)*step;
        }
        again = true;
      }
    }
    return again;
  }
  return {pose,input,advance};
}

// Run on the presenting thread. Do not race the display or try to replay
// missed frames when a tab resumes, a GPU stalls or the screen rotates.
export function startMotion(art:StageArt, initial:Pose, playback:Playback,
  present:(frame:StageFrame)=>void, failed:()=>void):Driver {
  const engine = motion(initial,playback);
  let raf = 0, last = 0, closed = false, active = playback.active;
  let prevTurn = NaN, resize = true;
  const request = () => { if (!closed && !raf) raf = requestAnimationFrame(frame); };
  function frame(now:number) {
    raf = 0;
    if (closed) return;
    const dt = last ? Math.min(36, Math.max(0,now-last)) : 0;
    last = now;
    const next = active && engine.advance(dt);
    const {pose} = engine;
    try {
      const boxes = art.draw(pose.turn,pose.spins);
      // Pure spins do not change the projected hit regions.
      if (boxes.length && (resize || prevTurn !== pose.turn)) {
        present({boxes,pose});
        resize = false;
        prevTurn = pose.turn;
      }
    } catch { failed(); return; }
    if (next) request();
    else last = 0;
  }
  request();
  return {
    send(event) {
      if (closed) return;
      engine.input(event);
      if (event.type === "playback") {
        if (active !== event.value.active) last = 0;
        active = event.value.active;
        if (!active && raf) { cancelAnimationFrame(raf); raf = 0; }
      }
      if (event.type === "resize") resize = true;
      if (active || resize) request();
    },
    dispose() {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(raf);
      art.dispose();
    },
  };
}
