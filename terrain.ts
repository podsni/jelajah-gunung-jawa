import { createNoise2D } from "simplex-noise";
import * as T from "three";
export const peaks = [
	{
		name: "Semeru",
		altitude: "3.676",
		time: "Fajar",
		sky: "496e91",
		fog: "ffcea0",
		sun: "ffbf7d",
		rock: "988077",
		forest: "344a35",
		rim: 0.55,
		height: 6.5,
		basin: 1,
		angle: 1.31,
	},
	{
		name: "Bromo",
		altitude: "2.329",
		time: "Senja",
		sky: "765873",
		fog: "ffb781",
		sun: "ff974c",
		rock: "b38c71",
		forest: "725141",
		rim: 2.55,
		height: 4.2,
		basin: 2.9,
		angle: 1.12,
	},
	{
		name: "Raung",
		altitude: "3.332",
		time: "Pagi",
		sky: "23587b",
		fog: "c3e0e4",
		sun: "fff7dc",
		rock: "7f8589",
		forest: "184036",
		rim: 3.65,
		height: 5.6,
		basin: 3.9,
		angle: 1.06,
	},
];
export type Peak = (typeof peaks)[number];
let seed = 43;
export const noise = createNoise2D(() => {
	seed = (seed * 16807) % 2147483647;
	return seed / 2147483647;
});
export function fbm(x: number, y: number, octaves = 6) {
	let a = 1,
		v = 0;
	for (let i = 0; i < octaves; i++) {
		v += a * noise(x, y);
		x = x * 2.05 + 12;
		y = y * 2.05 - 3;
		a *= 0.51;
	}
	return v;
}
export function elevation(p: Peak, a: number, r: number) {
	const x = r * Math.cos(a),
		z = r * Math.sin(a);
	const ribs = Math.abs(
		fbm(Math.cos(a) * 9 + 0.08 * r, Math.sin(a) * 9 + 0.09 * r),
	);
	const d = r - p.rim + 0.23 * noise(x * 0.45, z * 0.45);
	const outer =
		p.height * Math.exp(-0.14 * Math.max(0, d)) - 0.18 * Math.max(0, d);
	const inner =
		p.height - p.basin * Math.min(1, (Math.max(0, -d) * 2) / p.rim) ** 0.64;
	const ridges =
		(0.075 + 0.18 * Math.min(1, r / 4)) * ribs * Math.min(1, Math.abs(d) * 1.6);
	return (
		Math.max(0.12, Math.min(inner, outer) - ridges) +
		0.24 * fbm(x * 0.7, z * 0.7) +
		0.045 * fbm(x * 4, z * 4) +
		Math.min(1, r / 15) * 0.75 * fbm(x * 0.18, z * 0.18)
	);
}
const rgb = (hex: string) => new T.Color(`#${hex}`).convertLinearToSRGB();
export function landscape(p: Peak, segments: number) {
	const rows = segments / 2;
	const geometry = new T.PlaneGeometry(1, 1, segments, rows);
	const pos = geometry.attributes.position;
	const colors = new Float32Array(pos.count * 3);
	for (let j = 0; j <= rows; j++)
		for (let i = 0; i <= segments; i++) {
			const a = ((i % segments) * 2 * Math.PI) / segments,
				r = (12 * j) / rows + 21 * (j / rows) ** 5;
			pos.setXYZ(
				j * (segments + 1) + i,
				r * Math.cos(a),
				elevation(p, a, r),
				-r * Math.sin(a),
			);
		}
	geometry.computeVertexNormals();
	const n = new T.Vector3(),
		light = new T.Vector3(0.92, 0.44, -0.24).normalize();
	const forest = rgb(p.forest),
		rock = rgb(p.rock),
		sun = rgb(p.sun);
	const c = new T.Color(),
		ambient = rgb(p.sky);
	for (let i = 0; i < pos.count; i++) {
		n.fromBufferAttribute(geometry.attributes.normal, i);
		const x = pos.getX(i),
			z = pos.getZ(i),
			y = pos.getY(i);
		const grit = noise(14 * x, 14 * z);
		const stone = T.MathUtils.smoothstep(
			y / p.height + (1 - n.y) * 0.43 + grit * 0.06,
			0.38,
			0.8,
		);
		c.copy(forest).lerp(rock, stone);
		const shade = Math.max(0, n.dot(light));
		const brightness = 0.84 + 0.13 * grit + 0.16 * noise(x * 1.5, z * 1.5);
		c.multiplyScalar(brightness);
		c.setRGB(
			c.r * (0.22 + shade * sun.r * 1.85) + ambient.r * 0.15,
			c.g * (0.25 + shade * sun.g * 1.85) + ambient.g * 0.16,
			c.b * (0.31 + shade * sun.b * 1.85) + ambient.b * 0.21,
		);
		c.toArray(colors, i * 3);
	}
	geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
	return geometry;
}
