<script setup>
defineProps({ title: { type: String, required: true } })
</script>

<template>
  <div class="coming-soon">
    <div class="container">
      <h1>{{ title }}</h1>
      <p>Coming soon.</p>
    </div>
  </div>
</template>

<style scoped>
.coming-soon {
  min-height: 100vh;
  padding: 200px 0 60px;
  color: white;
  background: #121212;
  font-family: 'Courier New', Courier, monospace;
}

.container {
  max-width: 760px;
  margin: 0 auto;
  padding: 40px 20px;
  background: rgba(0, 0, 0, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

h1 {
  margin-bottom: 20px;
  font-size: 1.5rem;
  letter-spacing: 4px;
  text-transform: uppercase;
}

@media (max-width: 768px) {
  .coming-soon {
    padding-top: 150px;
  }
}
</style>
