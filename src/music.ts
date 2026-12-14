// Original score for Real Universe Explorer. MIDI note numbers, duration in seconds.
const scores = [
  {
    name: '蓝色晨昏线',
    bar: 8.6,
    pads: [
      [38, 45, 54, 57, 64],
      [35, 42, 50, 57, 62],
      [31, 38, 47, 54, 57],
      [33, 40, 50, 52, 59],
      [38, 45, 52, 54, 61],
      [30, 37, 45, 52, 57],
      [31, 38, 47, 50, 57],
      [33, 40, 47, 50, 52],
    ],
    melody: [
      [69, 76, 73],
      [71, 69],
      [66, 69, 74, 78],
      [76, 71],
      [69, 64, 66],
      [73, 69],
      [71, 74, 69],
      [64, 62],
    ],
  },
  {
    name: '星际潮汐',
    bar: 11.2,
    pads: [
      [33, 40, 48, 55, 59],
      [29, 36, 45, 52, 55],
      [36, 43, 50, 52, 59],
      [31, 38, 47, 50, 57],
      [33, 40, 48, 55, 62],
      [28, 35, 43, 50, 55],
      [29, 36, 45, 52, 60],
      [31, 38, 45, 50, 55],
    ],
    melody: [
      [76, 71, 67],
      [69, 72],
      [67, 62, 64],
      [62, 59],
      [64, 67, 72, 74],
      [71, 67],
      [64, 60, 67],
      [62, 57],
    ],
  },
]
export function music(
  panel: HTMLElement,
  button: HTMLElement,
  notify: (s: string) => void,
) {
  let ctx: AudioContext, master: GainNode, bus: GainNode
  let song = Number(localStorage.rueTrack) === 1 ? 1 : 0
  let level = Math.max(0, Math.min(100, Number(localStorage.rueVolume ?? 45)))
  let playing = false,
    barIndex = 0,
    next = 0,
    timer = 0,
    suspend = 0
  function init() {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    const compressor = ctx.createDynamicsCompressor()
    compressor.threshold.value = -14
    compressor.ratio.value = 3
    master.connect(compressor).connect(ctx.destination)
    newBus()
  }
  function newBus() {
    bus = ctx.createGain()
    bus.connect(master)
    for (const side of [-1, 1]) {
      const delay = ctx.createDelay(2),
        tone = ctx.createBiquadFilter(),
        fb = ctx.createGain(),
        pan = ctx.createStereoPanner()
      delay.delayTime.value = side === 1 ? 0.73 : 1.09
      tone.frequency.value = 1600
      pan.pan.value = 0.72 * side
      fb.gain.value = 0.31
      bus.connect(delay).connect(tone).connect(fb).connect(pan).connect(master)
      fb.connect(delay)
    }
  }
  function voice(
    note: number,
    t: number,
    attack: number,
    length: number,
    amp: number,
    pan: number,
    detune = 0,
    harmonic = 1,
  ) {
    const osc = ctx.createOscillator(),
      env = ctx.createGain(),
      stereo = ctx.createStereoPanner()
    osc.frequency.value = 440 * 2 ** ((note - 69) / 12) * harmonic
    osc.detune.setValueAtTime(detune, t)
    osc.detune.linearRampToValueAtTime(-detune * 0.6, t + length)
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(amp, t + attack)
    env.gain.exponentialRampToValueAtTime(0.00001, t + length)
    stereo.pan.value = pan
    osc.connect(env).connect(stereo).connect(bus)
    osc.start(t)
    osc.stop(t + length + 0.02)
    osc.onended = () => {
      osc.disconnect()
      env.disconnect()
      stereo.disconnect()
    }
  }
  function phrase(t: number) {
    const track = scores[song],
      i = barIndex % 8,
      d = track.bar,
      variation = Math.floor(barIndex / 8) % 3
    track.pads[i].forEach((n, j) => {
      const vol = [0.17, 0.112, 0.092, 0.075, 0.061][j]
      const a = barIndex === 0 ? 1.3 + j * 0.24 : 2.5 + j * 0.36
      voice(n, t, a, 2 * d, vol, (j - 2) * 0.28, 2 + j)
      voice(n, t + 0.04, a + 0.33, 1.8 * d, vol * 0.64, (2 - j) * 0.34, -4 - j)
      if (j < 2) voice(n + 12, t + 0.2, a, 1.6 * d, 0.028, 0)
    })
    track.melody[i].forEach((n, j) => {
      if (variation === 2 && j % 2) return
      const start =
        t + 0.42 + d * [0, 0.32, 0.53, 0.79][j] + (variation === 1 ? 0.5 : 0)
      const pitch = n + (variation === 1 && j === 0 ? 12 : 0)
      const v = song ? 0.056 : 0.081
      voice(pitch, start, 0.06, 6.7, v, Math.sin(i + j) * 0.52)
      voice(pitch, start, 0.028, 3, v * 0.34, -0.2, 3, 2)
      voice(pitch, start, 0.018, 1.35, v * 0.15, 0.25, -2, 3.003)
    })
    next += d
    barIndex++
  }
  function schedule() {
    if (!playing) return
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05
    while (next < ctx.currentTime + 2) phrase(next)
  }
  function volume() {
    if (ctx)
      master.gain.setTargetAtTime(
        playing ? level * 0.012 : 0,
        ctx.currentTime,
        0.09,
      )
  }
  function paint() {
    button.classList.toggle('playing', playing)
    button.title = playing ? '音乐播放中 · ' + scores[song].name : '背景音乐'
    button.setAttribute('aria-pressed', String(playing))
    panel.innerHTML =
      '<div><b>探索配乐</b><button id="musicPlay">' +
      (playing ? '暂停' : '播放') +
      '</button></div>' +
      scores
        .map(
          (s, i) =>
            '<button class="piece ' +
            (song === i ? 'on' : '') +
            '" data-track="' +
            i +
            '">0' +
            (i + 1) +
            '　' +
            s.name +
            '</button>',
        )
        .join('') +
      '<label>音量<input id="musicLevel" aria-label="音乐音量" type="range" value="' +
      level +
      '" min="0" max="100"><output>' +
      level +
      '%</output></label>'
    panel.querySelector<HTMLElement>('#musicPlay')!.onclick = toggle
    panel.querySelectorAll<HTMLElement>('[data-track]').forEach(
      (el) =>
        (el.onclick = async () => {
          const chosen = Number(el.dataset.track)
          if (chosen !== song) {
            song = chosen
            localStorage.rueTrack = String(song)
            if (ctx) {
              const old = bus
              old.gain.setTargetAtTime(0, ctx.currentTime, 0.14)
              setTimeout(() => old.disconnect(), 1000)
              newBus()
              barIndex = 0
              next = ctx.currentTime + 0.06
            }
          }
          if (!playing) await toggle()
          else {
            schedule()
            paint()
          }
        }),
    )
    const slider = panel.querySelector<HTMLInputElement>('input')!
    slider.oninput = () => {
      level = +slider.value
      localStorage.rueVolume = slider.value
      panel.querySelector('output')!.textContent = level + '%'
      volume()
    }
  }
  async function toggle() {
    clearTimeout(suspend)
    clearInterval(timer)
    try {
      if (!ctx) init()
      playing = !playing
      if (playing) {
        await ctx.resume()
        schedule()
        timer = window.setInterval(schedule, 400)
      } else suspend = window.setTimeout(() => ctx.suspend(), 570)
      volume()
    } catch {
      playing = false
      notify('无法启动音频，请检查浏览器的声音设置')
    }
    paint()
  }
  button.onclick = () => {
    panel.hidden = !panel.hidden
    if (!panel.hidden && !ctx) void toggle()
  }
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as Element).closest('#music,#musicPanel'))
      panel.hidden = true
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') panel.hidden = true
    if (
      e.code === 'KeyM' &&
      !e.repeat &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !(e.target as HTMLElement).matches('input,textarea,select')
    )
      void toggle()
  })
  paint()
}
