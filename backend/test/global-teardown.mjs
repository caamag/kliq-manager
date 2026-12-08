export default async function globalTeardown() {
  if (globalThis.__KLIQ_PG__) await globalThis.__KLIQ_PG__.stop()
}
