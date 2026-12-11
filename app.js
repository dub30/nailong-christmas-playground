(() => {
  "use strict";

  const byId = id => document.getElementById(id);
  const stage = byId("play");
  const cards = byId("cards");
  const charms = byId("tree-charms");
  const characters = [
    { id:"gold",  name:"布丁黄", english:"Pudding",   tone:"#edc881", x:69.6, y:30.2, width:5.2, tilt:-5 },
    { id:"pink",  name:"草莓粉", english:"Strawberry",tone:"#edacc7", x:62.9, y:51.2, width:5.7, tilt:6 },
    { id:"mint",  name:"薄荷绿", english:"Mint",      tone:"#9bd5b6", x:75.5, y:47.8, width:5.7, tilt:-7 },
    { id:"ice",   name:"冰川蓝", english:"Glacier",   tone:"#9dc9eb", x:58.9, y:75.2, width:6.2, tilt:-5 },
    { id:"lilac", name:"葡萄紫", english:"Grape",     tone:"#c6aae7", x:73.0, y:74.0, width:6.2, tilt:6 },
  ];
  const views = new Map();
  const reactions = new Map();
  const sounds = new Set();
  let soundOn = readSetting("sound", true);
  let snowOn = readSetting("snow", !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const theater = byId("show-stage");
  const film = byId("boxing-film");
  const troupe = window.NailongTroupe;
  let scene = "tree";
  let cameraOn = false;
  let selected = readSetting("collection", []);
  const collected = new Set(Array.isArray(selected) ? selected.filter(id => characters.some(c => c.id === id)) : []);

  function readSetting(key, fallback) {
    try {
      const raw = localStorage.getItem("nailong-winter." + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  }

  function saveSetting(key, value) {
    try { localStorage.setItem("nailong-winter." + key, JSON.stringify(value)); } catch {}
  }

  function setButtonIcon(button, icon) {
    button.querySelector("use").setAttribute("href", "#i-" + icon);
  }

  function createCharacters() {
    characters.forEach((character, index) => {
      const { id, name, english, tone, x, y, width, tilt } = character;
      const image = "assets/charm-" + id + ".webp";
      const label = "逗笑" + name + "奶龙";
      const charm = document.createElement("button");
      charm.type = "button";
      charm.className = "charm";
      charm.setAttribute("aria-label", label);
      charm.title = label;
      charm.dataset.charm = id;
      charm.style.cssText = `--x:${x}%;--y:${y}%;--w:${width}%;--tilt:${tilt}deg;--phase:-${index * 1.3}s`;
      charm.innerHTML = `<span class="charm-body"><span class="charm-lanyard"></span><img class="toy" draggable="false" src="${image}" alt=""></span><span class="reaction" aria-hidden="true">哈哈哈！</span>`;
      const card = document.createElement("button");
      card.type = "button";
      card.className = "card";
      card.style.setProperty("--tone", tone);
      card.dataset.card = id;
      card.setAttribute("aria-label", label);
      card.innerHTML = `<span class="card-portrait"><img draggable="false" src="${image}" alt=""></span><span class="card-info"><span class="card-en" lang="en">${english.toUpperCase()}</span><span class="card-name">${name}奶龙</span><span class="card-status"></span></span>`;
      [card, charm].forEach(button => button.addEventListener("click", () => laugh(character)));
      charms.append(charm);
      cards.append(card);
      views.set(id, { charm, card });
    });
    refreshCollection();
  }

  function refreshCollection() {
    for (const { id } of characters) {
      const { card } = views.get(id);
      const lit = collected.has(id);
      card.classList.toggle("lit", lit);
      const status = card.querySelector(".card-status");
      status.textContent = reactions.has(id) ? "哈哈哈哈！" : lit ? "已点亮" : "点击逗笑";
    }
    byId("count").textContent = collected.size;
  }

  function playLaugh(id) {
    if (!soundOn) return;
    // Repeated taps restart the laugh without stacking loud, overlapping audio.
    stopSounds();
    const sound = new Audio("assets/laugh.mp3");
    sound.volume = .7;
    sound.playbackRate = { gold:1, pink:1.09, mint:1.04, ice:.97, lilac:.93 }[id];
    sound.addEventListener("ended", () => sounds.delete(sound), { once:true });
    sounds.add(sound);
    sound.play().catch(() => sounds.delete(sound));
  }

  function stopSounds() {
    for (const sound of sounds) sound.pause();
    sounds.clear();
  }

  function laugh(character) {
    const { id, name } = character;
    const { charm, card } = views.get(id);
    clearTimeout(reactions.get(id));
    const reaction = charm.querySelector(".reaction");
    const clip = new Image();
    clip.alt = "";
    clip.src = "assets/laugh-reaction.webp";
    reaction.replaceChildren(clip, document.createTextNode("哈哈哈！"));
    charm.classList.add("laughing");
    card.classList.add("acting");
    if (!collected.has(id)) {
      collected.add(id);
      saveSetting("collection", [...collected]);
    }
    playLaugh(id);
    byId("announce").textContent = name + "奶龙捧腹大笑！" + (collected.size === 5 ? "五种挂件已集齐。" : "");
    reactions.set(id, setTimeout(() => {
      charm.classList.remove("laughing");
      card.classList.remove("acting");
      reaction.replaceChildren();
      reactions.delete(id);
      refreshCollection();
    }, 2450));
    refreshCollection();
  }

  function createSnow() {
    const snow = document.querySelector(".snow");
    let seed = 735;
    const random = () => ((seed = seed * 16807 % 2147483647) / 2147483647);
    for (let i = 0; i < 34; i++) {
      const flake = document.createElement("i");
      flake.style.cssText = `left:${random()*100}%;--wind:${(random()-.4)*60}px;--time:${8+random()*11}s;--delay:-${random()*20}s;--size:${1+random()*2.5}px;--alpha:${.2+random()*.45}`;
      snow.appendChild(flake);
    }
    refreshSnow();
  }

  function refreshSnow() {
    const button = byId("snow-toggle");
    const label = snowOn ? "关闭飘雪" : "开启飘雪";
    document.querySelector(".snow").hidden = !snowOn;
    button.setAttribute("aria-pressed", String(snowOn));
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  function refreshSound() {
    const label = soundOn ? "关闭音效" : "开启音效";
    [byId("sound"),byId("show-sound")].forEach(button => {
      button.title = label;
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(soundOn));
      setButtonIcon(button, soundOn ? "audio" : "muted");
    });
    film.muted = !soundOn;
  }

  function changeScene(next) {
    scene = next;
    theater.dataset.scene = next;
    const button = byId("show-action");
    button.disabled = next === "fusion";
    button.querySelector("span").textContent = {parade:"握拳合体",fusion:"正在合体",boxing:"张手列队"}[next] || "握拳合体";
    setButtonIcon(button, next === "boxing" ? "hand" : "fist");
    byId("show-title").textContent = next === "boxing" ? "圣诞雪地拳场" : "圣诞笑声剧场";
    byId("show-cue").textContent = next === "parade" ? (cameraOn ? "五色奶龙集合，向镜头握拳即可合体" : "五色奶龙集合，点下方按钮即可合体") :
      next === "fusion" ? "五只奶龙正在合为一体…" : "张开手掌，重新召集五只奶龙";
  }

  function parade() {
    if (scene === "parade") return;
    const origins = scene === "tree" ? characters.map(({id}) => views.get(id).charm.getBoundingClientRect()) : null;
    film.pause();
    byId("film-retry").hidden = true;
    stopSounds();
    if (!theater.open) {
      theater.showModal();
      document.body.classList.add("show-open");
      stage.classList.add("performing");
      byId("show-action").focus({preventScroll:true});
    }
    changeScene("parade");
    troupe.lineUp(origins);
    // Start loading the local film while the actors enter, before the fist arrives.
    if (film.readyState === 0 && film.preload !== "auto") {
      film.preload = "auto";
      film.load();
    }
  }

  async function playFilm() {
    if (scene !== "boxing" || document.hidden) return;
    try {
      await film.play();
      byId("film-retry").hidden = true;
    } catch (error) {
      if (scene !== "boxing" || error.name === "AbortError") return;
      // Some mobile browsers allow a camera-triggered video to start only muted.
      if (!film.muted && error.name === "NotAllowedError") {
        film.muted = true;
        try {
          await film.play();
          byId("show-sound").title = "开启原片声音";
          byId("show-sound").setAttribute("aria-label","开启原片声音");
          byId("show-sound").setAttribute("aria-pressed","false");
          setButtonIcon(byId("show-sound"),"muted");
          return;
        } catch {}
      }
      if (scene === "boxing") byId("film-retry").hidden = false;
    }
  }

  function fuse() {
    if (scene !== "parade") return;
    changeScene("fusion");
    stopSounds();
    troupe.fuse(() => {
      if (scene !== "fusion") return;
      changeScene("boxing");
      film.currentTime = 0;
      refreshSound();
      playFilm();
    });
  }

  function closeShow() {
    if (scene === "tree") return;
    changeScene("tree");
    window.NailoGesture.stop();
    troupe.reset();
    stopSounds();
    film.pause();
    if (film.readyState) film.currentTime = 0;
    if (theater.open) theater.close();
    stage.classList.remove("performing");
    document.body.classList.remove("show-open");
    cameraUI("off");
    refreshSound();
  }

  function cameraMessage(message = "") {
    const hint = byId("camera-hint");
    hint.textContent = message;
    hint.hidden = !message;
  }

  function cameraUI(status, message = "") {
    const btn = byId("gesture-toggle");
    const mode = byId("mode");
    cameraOn = ["loading","ready","tracking","lost"].includes(status);
    btn.setAttribute("aria-pressed", String(cameraOn));
    btn.querySelector("span").textContent = status === "loading" ? "取消启动" : cameraOn ? "关闭手势互动" : "开启手势互动";
    mode.querySelector("span").textContent = { loading:"正在开启摄像头", ready:"等待手掌", tracking:"手势互动中", lost:"等待手掌" }[status] || "点击互动模式";
    mode.classList.toggle("waiting", ["loading","ready","lost"].includes(status));
    cameraMessage(message);
  }

  function onCameraStatus(status, error) {
    const messages = {
      loading:"请允许摄像头访问，正在准备手势识别…",
      ready:"请向镜头张开手掌，召集五只奶龙。",
      tracking:"看到你的手了！张开手掌，让五只奶龙列队。",
      lost:"把手移回镜头，张开手掌就能继续。",
      denied:"摄像头权限未开启，可在浏览器中允许访问，或点「手动试玩」。",
      unsupported:location.protocol === "file:" ? "双击项目里的「打开圣诞树.cmd」即可启用摄像头，也可以直接试玩。" : "请用支持摄像头的浏览器通过 HTTPS 或 localhost 打开，也可以直接试玩。",
      error:error?.name === "NotFoundError" ? "没有检测到摄像头，点「手动试玩」也能玩。" : "摄像头暂未就绪，可以重试或点「手动试玩」。"
    };
    cameraUI(status, messages[status]);
    if (scene === "parade" && ["denied","error","lost"].includes(status)) {
      byId("show-cue").textContent = status === "lost" ? "手移回镜头后先张开，再握拳；也可点按钮合体" : "摄像头已断开，点按钮继续合体";
    }
  }

  byId("gesture-toggle").addEventListener("click", async () => {
    if (cameraOn) {
      window.NailoGesture.stop();
      cameraUI("off");
      return;
    }
    await window.NailoGesture.start({
      onStatus:onCameraStatus,
      onFist:fuse,
      onPalm:parade,
    });
  });
  byId("punch-toggle").addEventListener("click", parade);
  byId("show-action").addEventListener("click", () => scene === "boxing" ? parade() : fuse());
  byId("film-retry").addEventListener("click", playFilm);
  byId("show-exit").addEventListener("click", closeShow);
  theater.addEventListener("cancel", event => { event.preventDefault(); closeShow(); });
  theater.addEventListener("close", () => { if (!theater.open) closeShow(); });
  theater.addEventListener("nailong:land", event => {
    if (scene === "parade" && event.detail.index === 0 && !document.hidden) playLaugh(event.detail.id);
  });
  byId("snow-toggle").addEventListener("click", () => { snowOn = !snowOn; saveSetting("snow", snowOn); refreshSnow(); });
  function toggleSound() {
    soundOn = scene === "boxing" ? film.muted : !soundOn;
    saveSetting("sound", soundOn);
    if (!soundOn) stopSounds();
    refreshSound();
  }
  [byId("sound"),byId("show-sound")].forEach(button => button.addEventListener("click",toggleSound));

  const guide = byId("guide");
  byId("guide-open").addEventListener("click", () => guide.showModal());
  [byId("guide-done"),byId("guide-close")].forEach(btn => btn.addEventListener("click", () => guide.close()));
  guide.addEventListener("click", event => {
    const bounds = guide.getBoundingClientRect();
    if (event.target === guide && (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom)) guide.close();
  });

  function fullscreenLabel() {
    const active = Boolean(document.fullscreenElement) || stage.classList.contains("expanded");
    const label = active ? "退出全屏" : "全屏体验";
    byId("fullscreen").title = label;
    byId("fullscreen").setAttribute("aria-label", label);
  }
  byId("fullscreen").addEventListener("click", async () => {
    if (stage.classList.contains("expanded")) stage.classList.remove("expanded");
    else if (document.fullscreenElement) await document.exitFullscreen();
    else {
      try { await stage.requestFullscreen(); }
      catch { stage.classList.add("expanded"); }
    }
    fullscreenLabel();
  });
  document.addEventListener("fullscreenchange", fullscreenLabel);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !theater.open) {
      stage.classList.remove("expanded");
      fullscreenLabel();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { film.pause(); stopSounds(); }
    else if (scene === "boxing") playFilm();
  });
  window.addEventListener("pagehide", () => { closeShow(); stopSounds(); });
  window.addEventListener("pageshow", event => {
    if (event.persisted) cameraUI("off");
  });

  const navLinks = [...document.querySelectorAll(".main-nav a")];
  function activeNav(collection) {
    navLinks.forEach((link, i) => {
      const active = Boolean(i) === collection;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current","location");
      else link.removeAttribute("aria-current");
    });
  }
  navLinks.forEach(link => link.addEventListener("click", () => activeNav(link.hash === "#collection")));
  window.addEventListener("hashchange", () => activeNav(location.hash === "#collection"));
  activeNav(location.hash === "#collection");
  createCharacters();
  createSnow();
  refreshSound();
})();
