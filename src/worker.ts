import { star, PC } from './astro'
self.onmessage = ({ data: { rows, ms, key } }) => {
  const array = new Float32Array(rows.length * 3)
  rows.forEach((o: any, i: number) =>
    star(o, ms)
      .multiplyScalar(1 / PC)
      .toArray(array, 3 * i),
  )
  ;(self as any).postMessage({ key, array }, [array.buffer])
}
