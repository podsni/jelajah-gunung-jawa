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
		span: 14000,
		datum: 2900,
		relief: 1.15,
		distance: 16,
		minDistance: 10.5,
		angle: 1.31,
		yaw: 0,
		treeline: 2700,
		plume: 1.5,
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
		span: 9000,
		datum: 2150,
		relief: 1.65,
		distance: 13,
		minDistance: 7,
		angle: 1.1,
		yaw: Math.PI - 0.36,
		treeline: 2200,
		plume: 2.3,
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
		span: 14000,
		datum: 2880,
		relief: 1.2,
		distance: 12,
		minDistance: 7,
		angle: 1.12,
		yaw: 0,
		treeline: 2880,
		plume: 0,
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
const grid = 513;
export function decodeMap(buffer: ArrayBuffer) {
	if (buffer.byteLength !== grid * grid * 2)
		throw new Error("Ukuran peta tidak sesuai");
	const view = new DataView(buffer);
	return Uint16Array.from({ length: grid * grid }, (_, i) =>
		view.getUint16(2 * i, true),
	);
}
export function elevation(data: Uint16Array, x: number, z: number) {
	const u = T.MathUtils.clamp(x / 48 + 0.5, 0, 1) * 512;
	const v = T.MathUtils.clamp(z / 48 + 0.5, 0, 1) * 512;
	const i = Math.min(511, Math.floor(u)),
		j = Math.min(511, Math.floor(v));
	const row = (k: number) =>
		T.MathUtils.lerp(data[k * grid + i], data[k * grid + i + 1], u - i);
	return T.MathUtils.lerp(row(j), row(j + 1), v - j);
}
const rgb = (hex: string) => new T.Color(`#${hex}`).convertLinearToSRGB();
export function landscape(p: Peak, segments: number, data: Uint16Array) {
	const geometry = new T.PlaneGeometry(48, 48, segments, segments).rotateX(
		-Math.PI / 2,
	);
	const pos = geometry.attributes.position;
	const colors = new Float32Array(pos.count * 3);
	const scale = (48 * p.relief) / p.span;
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i),
			z = pos.getZ(i);
		pos.setY(i, (elevation(data, x, z) - p.datum) * scale);
	}
	geometry.computeVertexNormals();
	const n = new T.Vector3(),
		light = new T.Vector3(1, 0.42, -0.25)
			.normalize()
			.applyAxisAngle(new T.Vector3(0, 1, 0), p.yaw);
	const forest = rgb(p.forest),
		rock = rgb(p.rock),
		sun = rgb(p.sun),
		ambient = rgb(p.sky);
	const c = new T.Color(),
		leaf = rgb("70823f"),
		sand = rgb("ab967e");
	const smooth = T.MathUtils.smoothstep;
	for (let i = 0; i < pos.count; i++) {
		n.fromBufferAttribute(geometry.attributes.normal, i);
		const x = pos.getX(i),
			z = pos.getZ(i),
			y = pos.getY(i);
		const height = y / scale + p.datum;
		const fleck = noise(9 * x, 9 * z),
			patch = fbm(x * 0.45, z * 0.45, 4);
		const ash = p.name === "Bromo" && Math.hypot(x, z) < 4.3;
		const stone = ash
			? 1
			: Math.max(
					smooth(
						height + patch * 120 + fleck * 35,
						p.treeline - 190,
						p.treeline + 100,
					),
					1 - smooth(n.y, 0.56, 0.88),
				);
		c.copy(forest)
			.lerp(leaf, smooth(patch + 0.35 * fleck, -1.35, 1.4) * 0.76)
			.lerp(rock, stone);
		if (p.name === "Bromo" && height < 2150)
			c.lerp(sand, smooth(n.y, 0.91, 0.995));
		// Sample higher terrain toward the light to shade ravines and crater walls.
		let horizon = 0;
		for (let d = 0.18; d < 9; d *= 1.52) {
			const obstacle =
				(elevation(data, x + light.x * d, z + light.z * d) - p.datum) * scale;
			horizon = Math.max(horizon, (obstacle - y) / d);
		}
		const direct =
			Math.max(0, n.dot(light)) * (1 - 0.9 * smooth(horizon, 0.31, 0.57));
		const tint = (0.9 + 0.14 * fleck + 0.12 * patch) * (0.7 + 0.3 * n.y);
		c.multiplyScalar(tint);
		c.setRGB(
			c.r * (0.24 + direct * sun.r * 1.75) + ambient.r * 0.125,
			c.g * (0.28 + direct * sun.g * 1.75) + ambient.g * 0.135,
			c.b * (0.34 + direct * sun.b * 1.75) + ambient.b * 0.16,
		);
		c.toArray(colors, i * 3);
	}
	geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
	return geometry;
}
