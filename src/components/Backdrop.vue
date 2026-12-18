<script setup>
import { computed } from 'vue'
import { getTheme, decorTileUrl, decorOpacity } from '../lib/themes.js'

const props = defineProps({ theme: { type: String, required: true } })

const layerStyle = computed(() => ({
  backgroundImage: decorTileUrl(props.theme),
  opacity: decorOpacity(getTheme(props.theme)),
}))
</script>

<template>
  <div class="backdrop" aria-hidden="true">
    <!-- 換主題時舊圖案淡出、新圖案淡入 -->
    <Transition name="backdrop-fade">
      <div :key="theme" class="backdrop-layer" :style="layerStyle"></div>
    </Transition>
  </div>
</template>
