(() => {
  "use strict";

  const costumes = [
    ["gold", "#ffd278"], ["pink", "#ffb3d7"], ["mint", "#a2ffe3"],
    ["ice", "#9de2ff"], ["lilac", "#d5b3ff"],
  ];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const animations = new Set();
  let actors = [];
  let floor;
  let generation = 0;
  let frame = 0;

  function element(tag, className) {
    const node = document.createElement(tag);
    node.className = className;
    return node;
  }

  function costumeImage(id) {
    const image = new Image();
    image.alt = "";
    image.draggable = false;
    image.src = "assets/charm-" + id + ".webp";
    return image;
  }

  function move(x, y, scale, angle = 0) {
    return `translate3d(${x}px,${y}px,0) rotate(${angle}deg) scale(${scale})`;
  }

  function animate(node, keys, options, finished) {
    const animation = node.animate(keys, { fill:"both", ...options });
    animations.add(animation);
    const token = generation;
    animation.finished.then(() => {
      if (generation === token) finished?.();
    }, () => {});
    return animation;
  }

  function cancelMotions() {
    generation++;
    cancelAnimationFrame(frame);
    for (const animation of animations) animation.cancel();
    animations.clear();
  }

  function reset() {
    cancelMotions();
    floor?.replaceChildren();
    floor?.classList.remove("troupe-fusing");
    actors = [];
  }

  function makeActor([id, color], index) {
    const slot = element("div", "troupe-slot");
    slot.dataset.costume = id;
    slot.style.setProperty("--actor-tone", color);
    slot.style.setProperty("--slot", (10.8 + index * 19.6) + "%");
    slot.style.setProperty("--depth", [0, .65, .15, .7, .12][index] + "cqw");
    slot.style.setProperty("--giggle-beat", [1.30,1.21,1.37,1.25,1.33][index] + "s");
    slot.style.setProperty("--laugh-delay", (-index * .83) + "s");
    const shadow = element("div", "troupe-floor-shadow");
    const actor = element("div", "troupe-actor");
    const body = element("div", "troupe-laugh");
    const chuckle = element("span", "troupe-chuckle");
    chuckle.textContent = "哈";
    body.append(costumeImage(id));
    actor.append(body, chuckle);
    slot.append(shadow, actor);
    floor.append(slot);
    return { id, color, slot, actor };
  }

  function lineUp(origins) {
    reset();
    floor = document.getElementById("troupe-floor");
    if (!floor) return;
    floor.setAttribute("aria-hidden", "true");
    actors = costumes.map(makeActor);
    const stage = floor.getBoundingClientRect();
    const placements = actors.map(({slot}) => slot.getBoundingClientRect());
    actors.forEach(({ id, actor, slot }, index) => {
      const land = placements[index];
      const origin = origins?.[index];
      const startX = origin ? origin.left + origin.width / 2 : stage.left + stage.width / 2;
      const startY = origin ? origin.top + origin.height : stage.top + stage.height * .54;
      const dx = startX - land.left - land.width / 2;
      const dy = startY - land.bottom;
      const scale = origin?.height > 0 ? origin.height / land.height : .23;
      const hop = Math.min(stage.height * .135, land.height * .69);
      const tilt = dx < 0 ? 8 : -8;
      const duration = reduced.matches ? 100 : 830;
      const keys = reduced.matches ? [{opacity:0}, {opacity:1}] : [
        { transform:move(dx,dy,scale), opacity:origin ? 1 : 0, offset:0 },
        { transform:move(dx*.98,dy*.99 + land.height*.02,scale*.93,tilt*.3), opacity:1, offset:.12 },
        { transform:move(dx*.55,dy*.55-hop,.60+scale*.4,tilt), offset:.45 },
        { transform:move(dx*.045,dy*.045-hop*.19,.98,-tilt*.4), offset:.74 },
        { transform:move(0,0,1) + " scale(1.075,.88)", offset:.81 },
        { transform:move(0,-land.height*.045,1) + " scale(.98,1.026)", offset:.90 },
        { transform:move(0,0,1), offset:1 },
      ];
      animate(actor, keys, { duration, delay:index*(reduced.matches ? 42 : 192), easing:"linear" }, () => {
        slot.classList.add("landed");
        floor.dispatchEvent(new CustomEvent("nailong:land", { bubbles:true, detail:{ id, index } }));
      });
    });
  }

  // Sample one curve for both the actor and its ribbon so that the lights follow each body.
  function onCurve(path, time) {
    const progress = time * time * (3 - 2 * time);
    const inverse = 1 - progress;
    return {
      x:inverse*inverse*path.start.x + 2*inverse*progress*path.control.x + progress*progress*path.end.x,
      y:inverse*inverse*path.start.y + 2*inverse*progress*path.control.y + progress*progress*path.end.y,
    };
  }

  function drawFusion(paths, duration, stage) {
    const canvas = element("canvas", "troupe-trails");
    floor.append(canvas);
    const resolution = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(stage.width*resolution);
    canvas.height = Math.round(stage.height*resolution);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(resolution, resolution);
    ctx.lineCap = "round";
    const start = performance.now();
    const radius = Math.min(stage.width,stage.height);
    const end = paths[0].end;
    function draw(now) {
      const elapsed = now - start;
      ctx.clearRect(0,0,stage.width,stage.height);
      ctx.globalCompositeOperation = "lighter";
      for (const path of paths) {
        const t = (elapsed - path.delay) / duration;
        if (t <= 0 || t >= 1.23) continue;
        const head = Math.min(t,1);
        const tail = Math.max(0,t-.34);
        const alpha = Math.min(1, t*7, (1.23-t)*6);
        ctx.beginPath();
        for (let step=0; step<=16; step++) {
          const point = onCurve(path, tail + (head-tail)*step/16);
          if (step === 0) ctx.moveTo(point.x,point.y);
          else ctx.lineTo(point.x,point.y);
        }
        ctx.strokeStyle = path.color;
        ctx.globalAlpha = alpha*.24;
        ctx.lineWidth = Math.max(4, radius*.014);
        ctx.stroke();
        ctx.globalAlpha = alpha*.92;
        ctx.lineWidth = Math.max(1.3, radius*.0035);
        ctx.stroke();
      }
      const burst = (elapsed - duration*.90) / 400;
      if (burst > 0 && burst < 1) {
        const expansion = 1 - (1-burst)**3;
        ctx.lineWidth = Math.max(1, radius*.004*(1-burst));
        ctx.strokeStyle = "#ffdf8c";
        ctx.globalAlpha = .8*(1-burst);
        ctx.beginPath();
        ctx.arc(end.x, end.y, radius*(.025+.29*expansion), 0, Math.PI*2);
        ctx.stroke();
        for (let i=0; i<20; i++) {
          const angle = i*Math.PI/10;
          const reach = radius*(.05+expansion*(.22+.08*Math.sin(i*13)));
          const len = radius*.047*(1-burst);
          ctx.beginPath();
          ctx.moveTo(end.x+reach*Math.cos(angle),end.y+reach*Math.sin(angle));
          ctx.lineTo(end.x+(reach+len)*Math.cos(angle),end.y+(reach+len)*Math.sin(angle));
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      if (elapsed < duration + 410) frame = requestAnimationFrame(draw);
      else canvas.remove();
    }
    frame = requestAnimationFrame(draw);
  }

  function fuse(onMerged) {
    if (!actors.length) lineUp(null);
    if (!actors.length) { onMerged?.(); return; }
    const stage = floor.getBoundingClientRect();
    const end = { x:stage.width*.5, y:stage.height*.51 };
    const snap = actors.map(({slot,actor}) => {
      const rect = slot.getBoundingClientRect();
      const transform = getComputedStyle(actor).transform;
      const matrix = transform === "none" ? new DOMMatrixReadOnly() : new DOMMatrixReadOnly(transform);
      const center = new DOMPoint(0,-rect.height/2).matrixTransform(matrix);
      return {
        rect, matrix,
        x:rect.left-stage.left + rect.width/2,
        foot:rect.bottom-stage.top,
        center, scale:Math.hypot(matrix.a,matrix.b),
      };
    });
    cancelMotions();
    floor.querySelectorAll(".troupe-merged,.troupe-trails").forEach(node => node.remove());
    floor.classList.add("troupe-fusing");
    const duration = reduced.matches ? 170 : 650;
    const paths = actors.map(({actor,color}, index) => {
      const {rect,matrix,x,foot,center,scale} = snap[index];
      const start = { x:x+center.x, y:foot+center.y };
      const delay = reduced.matches ? 0 : [0,34,15,36,0][index];
      const travel = Math.hypot(end.x-start.x,end.y-start.y);
      const path = {
        start, end, delay, color,
        control:{
          x:(start.x+end.x)/2 + (index-2)*stage.width*.027,
          y:Math.min(start.y,end.y)-Math.min(stage.height*.21,travel*.55+26),
        },
      };
      const keys = [];
      for (let step=0; step<=18; step++) {
        const t = step/18;
        const point = onCurve(path,t);
        const size = scale * (1-.73*t*t);
        const tilt = (index-2)*8*Math.sin(t*Math.PI);
        keys.push({
          offset:t,
          opacity:t < .77 ? 1 : (1-t)/.23,
          transform:step === 0 ? matrix.toString() : move(point.x-x,point.y+rect.height*size/2-foot,size,tilt),
        });
      }
      animate(actor, reduced.matches ? [{opacity:1}, {opacity:0}] : keys, {duration,delay});
      return path;
    });
    if (!reduced.matches) drawFusion(paths,duration,stage);
    const merged = element("div", "troupe-merged");
    merged.append(costumeImage("gold"));
    floor.append(merged);
    const emergence = reduced.matches ? [{opacity:0},{opacity:1}] : [
      { opacity:0, transform:"scale(.17) rotate(-8deg)", offset:0 },
      { opacity:1, transform:"scale(.90) rotate(-3deg)", offset:.42 },
      { opacity:1, transform:"scale(1.11) rotate(2deg)", offset:.7 },
      { opacity:1, transform:"scale(1.035) rotate(0deg)", offset:1 },
    ];
    animate(merged, emergence, { duration:reduced.matches ? 130 : 430, delay:duration*.86 }, onMerged);
  }

  window.NailongTroupe = Object.freeze({ lineUp, fuse, reset });
})();
