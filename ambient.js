(() => {
  "use strict";
  const stage = document.getElementById("play");
  const world = stage?.querySelector(".world");
  const tree = document.getElementById("tree-charms");
  if (!world || !tree) return;

  const scene = document.createElement("div");
  scene.className = "ambient-scene";
  scene.setAttribute("aria-hidden", "true");
  world.insertBefore(scene, tree);

  // Paint the aurora once. Only its composited transform changes during playback.
  const sky = document.createElement("canvas");
  sky.className = "ambient-curtain";
  sky.width = 1240;
  sky.height = 286;
  const ctx = sky.getContext("2d");
  if (ctx) {
    scene.append(sky);
    const { width, height } = sky;
    for (let pixel = 0; pixel < width; pixel++) {
      const x = pixel / width;
      const left = Math.exp(-Math.pow((x - .405) / .205, 4));
      const right = Math.exp(-Math.pow((x - .925) / .105, 4));
      const intensity = .49 * left + .42 * right;
      if (intensity < .003) continue;
      const color = Math.sin(x * 25.2) > -.27 ? 0 : 1;
      const rayLength = .52 + .3 * Math.sin(24 * x) + .13 * Math.sin(77 * x);
      const fluting = .64 + .13 * Math.sin(490 * x) + .09 * Math.sin(759 * x) + .07 * Math.sin(289 * x);
      const edge = (.40 + .14 * Math.sin(13.3 * x + .5) + .075 * Math.sin(24 * x + 1.2) + .033 * Math.sin(51 * x)) * height;
      const depth = height * (.24 + .69 * rayLength);
      const tint = .5 + .5 * Math.sin(x * 19.1 - .35);
      const red = Math.round(104 - 29 * tint);
      const green = Math.round(162 + 68 * tint);
      const blue = Math.round(222 + 12 * (1 - tint));
      const rgb = red + "," + green + "," + blue;
      const glow = ctx.createLinearGradient(0, edge - depth, 0, edge + depth * .16);
      glow.addColorStop(0, "rgba(" + rgb + ",0)");
      glow.addColorStop(.44, "rgba(" + rgb + "," + (.14 * intensity * fluting) + ")");
      glow.addColorStop(.75, "rgba(" + rgb + "," + (.59 * intensity * fluting) + ")");
      glow.addColorStop(.86, "rgba(" + rgb + "," + (intensity * fluting) + ")");
      glow.addColorStop(1, "rgba(" + rgb + ",0)");
      ctx.fillStyle = glow;
      ctx.fillRect(pixel, edge - depth, 1, depth * 1.16);

      // A softer band gives the folds depth where two curtains cross.
      const farEdge = edge - height * (.085 + .08 * Math.sin(x * 20));
      const haze = ctx.createLinearGradient(0, farEdge - depth * .55, 0, farEdge + depth * .12);
      const farTint = color ? "141,131,231" : rgb;
      haze.addColorStop(0, "rgba(" + farTint + ",0)");
      haze.addColorStop(.78, "rgba(" + farTint + "," + (.33 * intensity * fluting) + ")");
      haze.addColorStop(1, "rgba(" + farTint + ",0)");
      ctx.fillStyle = haze;
      ctx.fillRect(pixel, farEdge - depth * .55, 1, depth * .67);
    }
  }

  function light(className, x, y, delay = 0) {
    const node = document.createElement("i");
    node.className = className;
    node.style.setProperty("--x", (100 * x / 1942) + "%");
    node.style.setProperty("--y", (100 * y / 809) + "%");
    node.style.setProperty("--delay", delay + "s");
    scene.append(node);
  }

  // Pixel centers of the bulbs along each pictured wire, in travel order.
  const bulbs = [
    [1404,187],[1296,235],[1248,226],[1179,326],[1249,354],[1290,361],[1330,364],
    [1487,326],[1567,289],[1626,440],[1575,469],[1517,481],[1464,493],[1353,544],
    [1209,547],[1148,514],[1096,467],[1007,583],[1049,604],[1083,632],
    [1497,691],[1558,663],[1596,639],[1644,601],[1716,582],
  ];
  bulbs.forEach(([x,y], i) => light("ambient-bulb", x, y, -5.6 + i * .11));
  light("ambient-star-glow",1369,68);
  light("ambient-glint",1350,53,-2.8);
  [[818,50],[1034,202],[1649,54],[1791,134]].forEach(([x,y], i) =>
    light("ambient-glint distant",x,y,i * -1.37));

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let inView = true;
  function updatePlayback() {
    const still = !inView || document.hidden || stage.classList.contains("performing");
    // Keep mutations idempotent as the observer also watches the class list.
    if (still !== stage.classList.contains("ambient-resting")) {
      stage.classList.toggle("ambient-resting", still);
    }
  }
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    updatePlayback();
  });
  visibilityObserver.observe(stage);
  new MutationObserver(updatePlayback).observe(stage, {attributes:true, attributeFilter:["class"]});
  document.addEventListener("visibilitychange", updatePlayback);
  updatePlayback();

  document.addEventListener("click", event => {
    const trigger = event.target.closest?.("[data-charm], [data-card]");
    if (!trigger || !inView || document.hidden || reducedMotion.matches || stage.classList.contains("performing")) return;
    const id = trigger.dataset.charm || trigger.dataset.card;
    const charm = tree.querySelector('[data-charm="' + CSS.escape(id) + '"]');
    const card = document.querySelector('[data-card="' + CSS.escape(id) + '"]');
    if (!charm || !card) return;

    const color = getComputedStyle(card).getPropertyValue("--tone").trim() || "#ffd783";
    const reach = Math.max(36, charm.offsetWidth);
    charm.querySelector(".ambient-burst")?.remove();
    const burst = document.createElement("span");
    burst.className = "ambient-burst";
    burst.setAttribute("aria-hidden", "true");
    const count = 18;
    for (let i = 0; i < count; i++) {
      const dot = document.createElement("i");
      dot.className = i % 3 ? "ambient-dust" : "ambient-dust star";
      const angle = (i + Math.random() * .7) / count * Math.PI * 2;
      const radius = (.68 + Math.random() * .53) * reach;
      const size = Math.max(2.4, reach * (i % 3 ? .047 : .115));
      dot.style.setProperty("--dx", Math.cos(angle) * radius + "px");
      dot.style.setProperty("--dy", Math.sin(angle) * radius * .88 - reach * .22 + "px");
      dot.style.setProperty("--life", (630 + Math.random() * 220) + "ms");
      dot.style.setProperty("--lag", (Math.random() * 50) + "ms");
      dot.style.setProperty("--size", size + "px");
      dot.style.setProperty("--spin", (Math.random() * 70 - 35) + "deg");
      dot.style.setProperty("--spark-color", i % 5 === 0 ? "#fff2bb" : color);
      burst.append(dot);
    }
    charm.append(burst);
    window.setTimeout(() => burst.remove(), 930);
  });
})();
