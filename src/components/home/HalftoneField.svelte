<script lang="ts">
  /**
   * Prints the current Home scene. The canvas only works while something is
   * changing: it settles, stops, and sleeps while the page is hidden.
   */
  import { onMount } from "svelte";
  import {
    buildLattice,
    MAX_DOTS,
    MIN_RADIUS,
    pitchFor,
    printScene,
    rippleDelays,
    stepRadii,
    type HalftoneScene,
    type Lattice,
    type Rect,
  } from "$lib/home/halftone";
  import { glyphMask } from "$lib/home/halftone-glyphs";

  let {
    scene,
    slot,
    origin = null,
    align = "end",
    still = false,
  }: {
    scene: HalftoneScene;
    /** Empty element the picture is printed into. */
    slot: HTMLElement | null;
    /** Element a change spreads from: the link field. */
    origin?: HTMLElement | null;
    align?: "start" | "end";
    still?: boolean;
  } = $props();

  const STRUCTURE_ANGLE = Math.PI / 4;
  const ACTION_ANGLE = Math.PI / 12;
  const RIPPLE_MS = 380;
  const SWELL_MS = 420;
  const PROGRESS_MS = 320;
  const POINTER_REACH = 74;

  type Plate = { lattice: Lattice; from: Float32Array; to: Float32Array; now: Float32Array; delays: Float32Array };

  let canvas: HTMLCanvasElement;
  let context: CanvasRenderingContext2D | null = null;
  let plates: { structure: Plate; action: Plate } | null = null;
  let inks = { structure: "#000", action: "#f00", blend: "multiply" as GlobalCompositeOperation };
  let width = 0;
  let height = 0;
  let duration = SWELL_MS;
  let startedAt = 0;
  let settled = true;
  let frame = 0;
  let request = 0;
  let printed = "";
  let mediaStill = false;
  let pointer = { x: 0, y: 0, force: 0, target: 0 };

  function plate(lattice: Lattice): Plate {
    const blank = () => new Float32Array(lattice.count);
    return { lattice, from: blank(), to: blank(), now: blank(), delays: blank() };
  }

  function relative(el: HTMLElement): Rect {
    const base = canvas.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.left - base.left, y: r.top - base.top, width: r.width, height: r.height };
  }

  /**
   * Where the shape goes: as large as the slot allows, standing on its lower
   * edge at rest and hanging from its upper edge while the page is open. The
   * arrow may stretch, because its shaft is only a line.
   */
  function printBox(el: HTMLElement): Rect {
    const r = relative(el);
    const arrow = scene.glyph === "arrow";
    const width = Math.min(align === "end" && !arrow ? r.width * 0.88 : r.width, r.height);
    const height = arrow ? Math.min(r.height, width * 1.4) : width;
    const top = align === "end" ? r.y + r.height - height : r.y;
    return { x: r.x + (r.width - width) / 2, y: top, width, height };
  }

  function readInks() {
    const style = getComputedStyle(canvas);
    const paper = getComputedStyle(document.documentElement).colorScheme.includes("dark");
    inks = {
      structure: style.color,
      action: style.outlineColor,
      blend: paper ? "screen" : "multiply",
    };
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    if (r.width !== width || r.height !== height) {
      width = r.width;
      height = r.height;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context?.setTransform(ratio, 0, 0, ratio, 0, 0);
      const area = { x: 0, y: 0, width, height };
      const pitch = pitchFor(width, height);
      plates = {
        structure: plate(buildLattice(area, pitch, STRUCTURE_ANGLE, MAX_DOTS)),
        action: plate(buildLattice(area, pitch, ACTION_ANGLE, MAX_DOTS)),
      };
      printed = "";
    }
    void print();
  }

  async function print() {
    if (!slot || !plates) return;
    const ticket = ++request;
    const mask = await glyphMask(scene.glyph);
    if (ticket !== request || !plates || !slot) return;
    const box = printBox(slot);
    if (box.width < 40) return;

    const picture = `${scene.kind === "fill" ? "shape" : scene.kind}|${scene.glyph}|${Math.round(box.x)}|${Math.round(box.y)}|${Math.round(box.width)}`;
    const first = printed === "";
    const changed = picture !== printed;
    printed = picture;

    const { structure, action } = plates;
    structure.from.set(structure.now);
    action.from.set(action.now);
    printScene(scene, mask, box, structure.lattice, action.lattice, structure.to, action.to);

    const quiet = still || mediaStill;
    if (changed && !quiet) {
      const at = origin ? relative(origin) : box;
      const from = { x: at.x + at.width / 2, y: at.y + at.height / 2 };
      const reach = Math.hypot(width, height) * 0.7;
      structure.delays = rippleDelays(structure.lattice, from, RIPPLE_MS, reach);
      action.delays = rippleDelays(action.lattice, from, RIPPLE_MS, reach);
      duration = first ? SWELL_MS * 1.6 : SWELL_MS;
    } else {
      structure.delays.fill(0);
      action.delays.fill(0);
      duration = quiet ? 1 : PROGRESS_MS;
    }
    startedAt = quiet ? -1e6 : performance.now();
    settled = false;
    wake();
  }

  function wake() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(tick);
  }

  function tick(time: number) {
    frame = 0;
    if (!plates) return;
    if (!settled) {
      const elapsed = time - startedAt;
      const a = stepRadii(plates.structure.from, plates.structure.to, plates.structure.delays, elapsed, duration, plates.structure.now);
      const b = stepRadii(plates.action.from, plates.action.to, plates.action.delays, elapsed, duration, plates.action.now);
      settled = a && b;
    }
    pointer.force += (pointer.target - pointer.force) * 0.18;
    if (Math.abs(pointer.target - pointer.force) < 0.01) pointer.force = pointer.target;
    draw();
    if (!settled || pointer.force !== pointer.target) wake();
  }

  function draw() {
    if (!context || !plates) return;
    context.clearRect(0, 0, width, height);
    context.globalCompositeOperation = "source-over";
    ink(plates.structure, inks.structure);
    context.globalCompositeOperation = inks.blend;
    ink(plates.action, inks.action);
  }

  function ink({ lattice, now }: Plate, color: string) {
    if (!context) return;
    const { x, y, count } = lattice;
    const press = pointer.force;
    context.fillStyle = color;
    context.beginPath();
    for (let i = 0; i < count; i++) {
      let r = now[i];
      if (press > 0) {
        const dx = x[i] - pointer.x;
        const dy = y[i] - pointer.y;
        const near = 1 - (dx * dx + dy * dy) / (POINTER_REACH * POINTER_REACH);
        if (near > 0) r += r * near * 0.42 * press;
      }
      if (r < MIN_RADIUS) continue;
      context.moveTo(x[i] + r, y[i]);
      context.arc(x[i], y[i], r, 0, Math.PI * 2);
    }
    context.fill();
  }

  function onPointer(e: PointerEvent) {
    if (e.pointerType !== "mouse" || still || mediaStill || !canvas) return;
    const base = canvas.getBoundingClientRect();
    pointer.x = e.clientX - base.left;
    pointer.y = e.clientY - base.top;
    const inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= width && pointer.y <= height;
    pointer.target = inside ? 1 : 0;
    if (inside || pointer.force > 0) wake();
  }

  $effect(() => {
    void [scene.kind, scene.glyph, scene.progress, align, still];
    if (slot && plates) void print();
  });

  $effect(() => {
    if (!slot) return;
    const observer = new ResizeObserver(resize);
    observer.observe(slot);
    return () => observer.disconnect();
  });

  onMount(() => {
    context = canvas.getContext("2d");
    readInks();
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const setStill = () => (mediaStill = query.matches);
    setStill();
    query.addEventListener("change", setStill);

    const size = new ResizeObserver(resize);
    size.observe(canvas);
    const theme = new MutationObserver(() => {
      readInks();
      wake();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const leave = () => {
      pointer.target = 0;
      wake();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);

    return () => {
      cancelAnimationFrame(frame);
      request++;
      size.disconnect();
      theme.disconnect();
      query.removeEventListener("change", setStill);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  });
</script>

<canvas bind:this={canvas} class="halftone" aria-hidden="true" data-scene={scene.kind} data-glyph={scene.glyph}></canvas>

<style>
  .halftone {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    /* The two inks travel through computed colours so color-mix() resolves. */
    color: var(--ink-structure);
    outline: 0 solid var(--ink-action);
  }
</style>
