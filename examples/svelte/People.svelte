<script>
  import { onMount } from "svelte";

  let { scene = "belt" } = $props();

  // The element needs a browser: onMount never runs on the server.
  onMount(() => {
    void import("@johnmorrisdotca/hito-people/element");
  });
</script>

<hito-people {scene} style="max-width: 480px"></hito-people>
