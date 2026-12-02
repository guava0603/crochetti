<template>
  <!-- 年度回顧: bold geometric shapes on a dark canvas, placed away from text that sits on the canvas. -->
  <div class="print-style-backdrop print-style-backdrop--recap" aria-hidden="true">
    <div class="recap-shape recap-shape--sun" />
    <div class="recap-shape recap-shape--rings" />
    <div class="recap-shape recap-shape--pill" />
    <div class="recap-shape recap-shape--quarter" />
    <div class="recap-shape recap-shape--stripes" />
  </div>
</template>

<script setup>
defineOptions({ name: 'RecapPrintBackdrop' })
</script>

<style scoped>
.print-style-backdrop--recap {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  border-radius: inherit;
  background: #0f0f14;
}

.recap-shape {
  position: absolute;
}

/* Big lime disc on the right, below the title (a long title must not run onto it). */
.recap-shape--sun {
  top: 6.5rem;
  right: -5.5rem;
  width: 11rem;
  height: 11rem;
  border-radius: 50%;
  background: #d6ff3f;
}

/* Concentric outline rings, top left. */
.recap-shape--rings {
  top: -3rem;
  left: -3rem;
  width: 9rem;
  height: 9rem;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.16);
  box-shadow:
    0 0 0 1.1rem #0f0f14,
    0 0 0 calc(1.1rem + 2px) rgba(255, 255, 255, 0.12),
    0 0 0 2.2rem #0f0f14,
    0 0 0 calc(2.2rem + 2px) rgba(255, 255, 255, 0.08);
}

/* Tilted hot-pink pill on the left edge. */
.recap-shape--pill {
  top: 55%;
  left: -3.25rem;
  width: 7.5rem;
  height: 2.75rem;
  border-radius: 999px;
  background: #ff3d8b;
  transform: rotate(-24deg);
}

/* Electric-blue quarter circle in the bottom left corner (the completed time is on the right). */
.recap-shape--quarter {
  left: -6rem;
  bottom: -6rem;
  width: 14rem;
  height: 14rem;
  border-radius: 50%;
  background: #3d6bff;
}

/* Short diagonal stripe band, bottom right above the completed time. */
.recap-shape--stripes {
  right: 1rem;
  bottom: 2.75rem;
  width: 5rem;
  height: 1rem;
  background: repeating-linear-gradient(
    -45deg,
    #ffa24c 0 0.3rem,
    transparent 0.3rem 0.6rem
  );
}
</style>
