<script setup>
import { onMounted } from "vue";

defineProps({ scene: { type: String, default: "swimmers" } });

// The element needs a browser: import it once the component is on the page, never while a server renders it.
onMounted(() => import("@johnmorrisdotca/hito-people/element"));
</script>

<template>
  <hito-people :scene="scene" style="max-width: 480px"></hito-people>
</template>
